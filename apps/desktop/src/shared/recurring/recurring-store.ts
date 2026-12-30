import type { getDb } from "@/lib/db";
import { newId } from "@/lib/id";
import { loadBudgets, loadCategoryNodes } from "@/shared/budgets/budget-store";
import { defaultBudgetId } from "@/shared/budgets/budget-rules";

import {
  checkRecurringRules,
  dueDates,
  nextDateAfterResume,
  nextDateAfterSave,
  occurrenceAfter,
  occurrenceDateTime,
  occurrenceId,
  type RecurringInput,
  type RecurringRule,
} from "./recurring-rules";

type Db = Awaited<ReturnType<typeof getDb>>;

type Row = {
  id: string;
  type: RecurringRule["type"];
  amount: number;
  note: string;
  account_id: string;
  transfer_account_id: string | null;
  category_id: string | null;
  budget_mode: RecurringRule["budgetMode"];
  budget_id: string | null;
  frequency: RecurringRule["frequency"];
  start_date: string;
  end_date: string | null;
  next_date: string;
  mode: RecurringRule["mode"];
  active: number;
};

const COLUMNS = `id, type, amount, note, account_id, transfer_account_id, category_id, budget_mode, budget_id,
  frequency, start_date, end_date, next_date, mode, active`;

const toRule = (row: Row): RecurringRule => ({
  id: row.id,
  type: row.type,
  amount: row.amount,
  note: row.note,
  accountId: row.account_id,
  transferAccountId: row.transfer_account_id,
  categoryId: row.category_id,
  budgetMode: row.budget_mode,
  budgetId: row.budget_id,
  frequency: row.frequency,
  startDate: row.start_date,
  endDate: row.end_date,
  nextDate: row.next_date,
  mode: row.mode,
  active: row.active === 1,
});

export async function loadRules(db: Db): Promise<RecurringRule[]> {
  const rows = await db.select<Row[]>(`SELECT ${COLUMNS} FROM recurring_rules ORDER BY next_date, id`);
  return rows.map(toRule);
}

export async function loadRule(db: Db, id: string): Promise<RecurringRule | null> {
  const rows = await db.select<Row[]>(`SELECT ${COLUMNS} FROM recurring_rules WHERE id = $1`, [id]);
  return rows[0] ? toRule(rows[0]) : null;
}

export async function saveRule(db: Db, input: RecurringInput, today: string): Promise<string> {
  const previous = input.id ? (await loadRule(db, input.id)) ?? undefined : undefined;
  const reason = checkRecurringRules(input, previous, today);
  if (reason) throw new Error(reason);

  const id = previous?.id ?? newId();
  const transfer = input.type === "transfer";
  const expense = input.type === "expense";
  const values = [
    id,
    input.type,
    input.amount,
    input.note.trim(),
    input.accountId,
    transfer ? input.transferAccountId : null,
    transfer ? null : input.categoryId,
    expense ? input.budgetMode : "auto",
    expense && input.budgetMode === "manual" ? input.budgetId : null,
    input.frequency,
    input.startDate,
    input.endDate,
    nextDateAfterSave(previous, input, today),
    input.mode,
  ];

  if (previous) {
    await db.execute(
      `UPDATE recurring_rules SET type = $2, amount = $3, note = $4, account_id = $5, transfer_account_id = $6,
         category_id = $7, budget_mode = $8, budget_id = $9, frequency = $10, start_date = $11, end_date = $12,
         next_date = $13, mode = $14 WHERE id = $1`,
      values
    );
  } else {
    await db.execute(
      `INSERT INTO recurring_rules (${COLUMNS})
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 1)`,
      values
    );
  }
  return id;
}

export async function deleteRule(db: Db, id: string): Promise<void> {
  // Transaksi yang sudah tercatat tidak ikut terhapus.
  await db.execute("DELETE FROM recurring_rules WHERE id = $1", [id]);
}

export async function setRuleActive(db: Db, id: string, active: boolean, today: string): Promise<void> {
  const rule = await loadRule(db, id);
  if (!rule) return;
  const nextDate = active ? nextDateAfterResume(rule, today) : rule.nextDate;
  await db.execute("UPDATE recurring_rules SET active = $1, next_date = $2 WHERE id = $3", [active ? 1 : 0, nextDate, id]);
}

async function advance(db: Db, rule: RecurringRule, date: string): Promise<void> {
  await db.execute("UPDATE recurring_rules SET next_date = $1 WHERE id = $2", [
    occurrenceAfter(rule.startDate, rule.frequency, date),
    rule.id,
  ]);
}

// Jadwal hanya boleh memakai akun kas/bank yang masih ada: utang, valas, investasi, dan titipan punya
// pencatatan sendiri.
async function assertCashAccounts(db: Db, rule: RecurringRule): Promise<void> {
  const ids = rule.type === "transfer" ? [rule.accountId, rule.transferAccountId] : [rule.accountId];
  for (const id of ids) {
    const rows = await db.select<{ account_type: string }[]>("SELECT account_type FROM accounts WHERE id = $1", [id]);
    if (rows[0]?.account_type !== "cash") {
      throw new Error(`Akun untuk "${rule.note}" sudah tidak ada. Ubah jadwalnya dulu.`);
    }
  }
}

async function categoryFor(db: Db, rule: RecurringRule): Promise<string | null> {
  if (rule.type === "transfer" || !rule.categoryId) return null;
  const rows = await db.select<{ id: string }[]>("SELECT id FROM categories WHERE id = $1 AND type = $2", [
    rule.categoryId,
    rule.type,
  ]);
  return rows[0]?.id ?? null;
}

async function budgetFor(db: Db, rule: RecurringRule, categoryId: string | null): Promise<string | null> {
  if (rule.type !== "expense") return null;
  const budgets = await loadBudgets(db);
  if (rule.budgetMode === "manual") return budgets.some((budget) => budget.id === rule.budgetId) ? rule.budgetId : null;
  return defaultBudgetId(categoryId, await loadCategoryNodes(db), budgets);
}

export type RecordResult = { transactionId: string; created: boolean };

/**
 * Catat jatuh tempo tertua sebuah jadwal. `date` harus sama dengan nextDate: tombol yang ditekan dua kali atau
 * layar yang basi tidak boleh mencatat dua kali.
 */
export async function recordOccurrence(
  db: Db,
  ruleId: string,
  date: string,
  amount?: number
): Promise<RecordResult | null> {
  const rule = await loadRule(db, ruleId);
  if (!rule || rule.nextDate !== date) return null;
  if (amount !== undefined && !(amount > 0)) throw new Error("Nominal harus lebih dari 0");

  const transactionId = occurrenceId(rule.id, date);
  const existing = await db.select<{ id: string }[]>("SELECT id FROM transactions WHERE id = $1", [transactionId]);
  // Sudah ada (dicatat di perangkat lain dan sudah tertarik): cukup majukan jadwalnya.
  if (existing.length > 0) {
    await advance(db, rule, date);
    return { transactionId, created: false };
  }

  await assertCashAccounts(db, rule);
  const categoryId = await categoryFor(db, rule);
  await db.execute(
    `INSERT INTO transactions (id, type, amount, category_id, account_id, transfer_account_id, note, date, source, budget_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'manual', $9)`,
    [
      transactionId,
      rule.type,
      amount ?? rule.amount,
      categoryId,
      rule.accountId,
      rule.type === "transfer" ? rule.transferAccountId : null,
      rule.note,
      occurrenceDateTime(date),
      await budgetFor(db, rule, categoryId),
    ]
  );
  await advance(db, rule, date);
  return { transactionId, created: true };
}

export async function skipOccurrence(db: Db, ruleId: string, date: string): Promise<boolean> {
  const rule = await loadRule(db, ruleId);
  if (!rule || rule.nextDate !== date) return false;
  await advance(db, rule, date);
  return true;
}

export type AutoRecorded = { ruleId: string; transactionId: string; note: string };

/** Catat semua jatuh tempo jadwal "otomatis". Jadwal yang gagal (mis. akunnya dihapus) dilaporkan, bukan diam. */
export async function runAutoRules(
  db: Db,
  today: string
): Promise<{ recorded: AutoRecorded[]; touched: string[]; errors: string[] }> {
  const recorded: AutoRecorded[] = [];
  const touched: string[] = [];
  const errors: string[] = [];

  for (const rule of await loadRules(db)) {
    if (rule.mode !== "auto") continue;
    for (const date of dueDates(rule, today)) {
      try {
        const result = await recordOccurrence(db, rule.id, date);
        if (!result) break;
        if (!touched.includes(rule.id)) touched.push(rule.id);
        if (result.created) recorded.push({ ruleId: rule.id, transactionId: result.transactionId, note: rule.note });
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
        break;
      }
    }
  }
  return { recorded, touched, errors };
}

import type { SQLiteDatabase } from "expo-sqlite";
import { generateId } from "@/lib/database/generate-id";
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

// Pasangan apps/desktop/src/shared/recurring/recurring-store.ts. Antrean kirim diisi trigger SQLite (0021_recurring.ts).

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

export async function loadRules(db: SQLiteDatabase): Promise<RecurringRule[]> {
  const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM recurring_rules ORDER BY next_date, id`);
  return rows.map(toRule);
}

export async function loadRule(db: SQLiteDatabase, id: string): Promise<RecurringRule | null> {
  const row = await db.getFirstAsync<Row>(`SELECT ${COLUMNS} FROM recurring_rules WHERE id = ?`, [id]);
  return row ? toRule(row) : null;
}

export async function saveRule(db: SQLiteDatabase, input: RecurringInput, today: string): Promise<string> {
  const previous = input.id ? ((await loadRule(db, input.id)) ?? undefined) : undefined;
  const reason = checkRecurringRules(input, previous, today);
  if (reason) throw new Error(reason);

  const id = previous?.id ?? generateId();
  const transfer = input.type === "transfer";
  const expense = input.type === "expense";
  const values = [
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
    await db.runAsync(
      `UPDATE recurring_rules SET type = ?, amount = ?, note = ?, account_id = ?, transfer_account_id = ?,
         category_id = ?, budget_mode = ?, budget_id = ?, frequency = ?, start_date = ?, end_date = ?,
         next_date = ?, mode = ? WHERE id = ?`,
      [...values, id]
    );
  } else {
    await db.runAsync(
      `INSERT INTO recurring_rules (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [id, ...values]
    );
  }
  return id;
}

export async function deleteRule(db: SQLiteDatabase, id: string): Promise<void> {
  // Transaksi yang sudah tercatat tidak ikut terhapus.
  await db.runAsync("DELETE FROM recurring_rules WHERE id = ?", [id]);
}

export async function setRuleActive(db: SQLiteDatabase, id: string, active: boolean, today: string): Promise<void> {
  const rule = await loadRule(db, id);
  if (!rule) return;
  const nextDate = active ? nextDateAfterResume(rule, today) : rule.nextDate;
  await db.runAsync("UPDATE recurring_rules SET active = ?, next_date = ? WHERE id = ?", [active ? 1 : 0, nextDate, id]);
}

async function advance(db: SQLiteDatabase, rule: RecurringRule, date: string): Promise<void> {
  await db.runAsync("UPDATE recurring_rules SET next_date = ? WHERE id = ?", [
    occurrenceAfter(rule.startDate, rule.frequency, date),
    rule.id,
  ]);
}

// Jadwal hanya boleh memakai akun kas/bank yang masih ada: utang, valas, investasi, dan titipan punya
// pencatatan sendiri.
async function assertCashAccounts(db: SQLiteDatabase, rule: RecurringRule): Promise<void> {
  const ids = rule.type === "transfer" ? [rule.accountId, rule.transferAccountId] : [rule.accountId];
  for (const id of ids) {
    const row = await db.getFirstAsync<{ account_type: string }>("SELECT account_type FROM accounts WHERE id = ?", [id]);
    if (row?.account_type !== "cash") {
      throw new Error(`Akun untuk "${rule.note}" sudah tidak ada. Ubah jadwalnya dulu.`);
    }
  }
}

async function categoryFor(db: SQLiteDatabase, rule: RecurringRule): Promise<string | null> {
  if (rule.type === "transfer" || !rule.categoryId) return null;
  const row = await db.getFirstAsync<{ id: string }>("SELECT id FROM categories WHERE id = ? AND type = ?", [
    rule.categoryId,
    rule.type,
  ]);
  return row?.id ?? null;
}

async function budgetFor(db: SQLiteDatabase, rule: RecurringRule, categoryId: string | null): Promise<string | null> {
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
  db: SQLiteDatabase,
  ruleId: string,
  date: string,
  amount?: number
): Promise<RecordResult | null> {
  const rule = await loadRule(db, ruleId);
  if (!rule || rule.nextDate !== date) return null;
  if (amount !== undefined && !(amount > 0)) throw new Error("Nominal harus lebih dari 0");

  const transactionId = occurrenceId(rule.id, date);
  const existing = await db.getFirstAsync("SELECT id FROM transactions WHERE id = ?", [transactionId]);
  // Sudah ada (dicatat di perangkat lain dan sudah tertarik): cukup majukan jadwalnya.
  if (existing) {
    await advance(db, rule, date);
    return { transactionId, created: false };
  }

  await assertCashAccounts(db, rule);
  const categoryId = await categoryFor(db, rule);
  const budgetId = await budgetFor(db, rule, categoryId);
  // Satu transaksi SQLite: jadwal tidak boleh maju tanpa transaksinya, atau sebaliknya.
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO transactions (id, type, amount, category_id, account_id, transfer_account_id, note, date, budget_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        transactionId,
        rule.type,
        amount ?? rule.amount,
        categoryId,
        rule.accountId,
        rule.type === "transfer" ? rule.transferAccountId : null,
        rule.note,
        occurrenceDateTime(date),
        budgetId,
      ]
    );
    await advance(db, rule, date);
  });
  return { transactionId, created: true };
}

export async function skipOccurrence(db: SQLiteDatabase, ruleId: string, date: string): Promise<boolean> {
  const rule = await loadRule(db, ruleId);
  if (!rule || rule.nextDate !== date) return false;
  await advance(db, rule, date);
  return true;
}

export type AutoRecorded = { ruleId: string; transactionId: string; note: string };

/** Catat semua jatuh tempo jadwal "otomatis". Jadwal yang gagal (mis. akunnya dihapus) dilaporkan, bukan diam. */
export async function runAutoRules(
  db: SQLiteDatabase,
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

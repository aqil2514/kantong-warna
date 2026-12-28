import type { getDb } from "@/lib/db";
import { newId } from "@/lib/id";

import {
  changeLimit,
  checkBudgetRules,
  idsToBackfill,
  limitForMonth,
  spentForMonth,
  type BudgetInput,
  type BudgetKind,
  type BudgetLimit,
  type CategoryNode,
} from "./budget-rules";

type Db = Awaited<ReturnType<typeof getDb>>;

export type Budget = {
  id: string;
  name: string;
  kind: BudgetKind;
  categoryIds: string[];
  limits: BudgetLimit[];
};

export type SaveBudgetInput = BudgetInput & {
  /** Bulan "YYYY-MM" tempat batas baru mulai berlaku. */
  month: string;
  oneMonth?: boolean;
  includeMonthTransactions?: boolean;
};

export type BudgetUsage = { budget: Budget; limit: number; spent: number; remaining: number };

export type BudgetOverview = { items: BudgetUsage[]; unassigned: { count: number; total: number } };

// Sama dengan canHaveBudget, dalam SQL.
const COUNTED = `transactions.type = 'expense' AND transactions.is_cash_neutral = 0
  AND NOT EXISTS (SELECT 1 FROM accounts WHERE accounts.id = transactions.account_id AND accounts.account_type = 'third_party')`;

export async function loadBudgets(db: Db): Promise<Budget[]> {
  const budgets = await db.select<{ id: string; name: string; kind: BudgetKind }[]>(
    "SELECT id, name, kind FROM budgets ORDER BY created_at, id"
  );
  const categories = await db.select<{ budget_id: string; category_id: string }[]>(
    "SELECT budget_id, category_id FROM budget_categories ORDER BY id"
  );
  const limits = await db.select<{ budget_id: string; month: string; amount: number; one_month: number }[]>(
    "SELECT budget_id, month, amount, one_month FROM budget_limits ORDER BY month, one_month"
  );

  return budgets.map((budget) => ({
    ...budget,
    categoryIds: categories.filter((row) => row.budget_id === budget.id).map((row) => row.category_id),
    limits: limits
      .filter((row) => row.budget_id === budget.id)
      .map((row) => ({ month: row.month, amount: row.amount, oneMonth: row.one_month === 1 })),
  }));
}

export async function loadCategoryNodes(db: Db): Promise<CategoryNode[]> {
  const rows = await db.select<{ id: string; parent_id: string | null }[]>("SELECT id, parent_id FROM categories");
  return rows.map((row) => ({ id: row.id, parentId: row.parent_id }));
}

/** Pengeluaran bulan itu yang akan ikut masuk kalau "masukkan transaksi bulan ini" dipilih. */
export async function findBackfill(
  db: Db,
  input: { id?: string; categoryIds: string[]; month: string }
): Promise<{ ids: string[]; total: number }> {
  const budgetId = input.id ?? "new-budget";
  const budgets = (await loadBudgets(db)).filter((budget) => budget.id !== budgetId);
  const rows = await db.select<
    { id: string; amount: number; category_id: string | null; budget_id: string | null; date: string }[]
  >(
    `SELECT id, amount, category_id, budget_id, date FROM transactions
     WHERE ${COUNTED} AND substr(date, 1, 7) = $1 ORDER BY date, id`,
    [input.month]
  );
  const ids = idsToBackfill(
    rows.map((row) => ({
      id: row.id,
      type: "expense" as const,
      isCashNeutral: false,
      accountType: null,
      categoryId: row.category_id,
      budgetId: row.budget_id,
      date: row.date,
    })),
    budgetId,
    input.month,
    await loadCategoryNodes(db),
    [...budgets, { id: budgetId, name: "", categoryIds: input.categoryIds }]
  );
  const wanted = new Set(ids);
  return { ids, total: rows.reduce((sum, row) => (wanted.has(row.id) ? sum + row.amount : sum), 0) };
}

function nextLimits(existing: Budget | undefined, input: SaveBudgetInput): BudgetLimit[] {
  const { month, amount } = input;
  if (!existing) return [{ month, amount, oneMonth: false }];

  // Sekali pakai hanya punya satu batas.
  if (input.kind === "once") return [{ month: existing.limits[0]?.month ?? month, amount, oneMonth: false }];

  if (limitForMonth(existing.limits, month) === amount) return existing.limits;
  return changeLimit(existing.limits, month, amount, input.oneMonth ?? false);
}

export async function saveBudget(db: Db, input: SaveBudgetInput): Promise<{ id: string; assignedIds: string[] }> {
  const budgets = await loadBudgets(db);
  const reason = checkBudgetRules(input, budgets);
  if (reason) throw new Error(reason);

  const existing = budgets.find((budget) => budget.id === input.id);
  const id = existing?.id ?? input.id ?? newId();
  const name = input.name.trim();

  // Induk selalu di-UPDATE supaya updated_at naik walau yang berubah cuma batas atau kategorinya.
  if (existing) {
    await db.execute("UPDATE budgets SET name = $1, kind = $2 WHERE id = $3", [name, input.kind, id]);
  } else {
    await db.execute("INSERT INTO budgets (id, name, kind) VALUES ($1, $2, $3)", [id, name, input.kind]);
  }

  const limits = nextLimits(existing, input);
  await db.execute("DELETE FROM budget_limits WHERE budget_id = $1", [id]);
  for (const limit of limits) {
    await db.execute(
      "INSERT INTO budget_limits (id, budget_id, month, amount, one_month) VALUES ($1, $2, $3, $4, $5)",
      [newId(), id, limit.month, limit.amount, limit.oneMonth ? 1 : 0]
    );
  }

  await db.execute("DELETE FROM budget_categories WHERE budget_id = $1", [id]);
  for (const categoryId of input.categoryIds) {
    await db.execute("INSERT INTO budget_categories (id, budget_id, category_id) VALUES ($1, $2, $3)", [
      newId(),
      id,
      categoryId,
    ]);
  }

  if (!input.includeMonthTransactions) return { id, assignedIds: [] };

  const { ids } = await findBackfill(db, { id, categoryIds: input.categoryIds, month: input.month });
  for (const transactionId of ids) {
    await db.execute("UPDATE transactions SET budget_id = $1 WHERE id = $2", [id, transactionId]);
  }
  return { id, assignedIds: ids };
}

export async function deleteBudget(db: Db, id: string): Promise<{ detachedIds: string[] }> {
  const rows = await db.select<{ id: string }[]>("SELECT id FROM transactions WHERE budget_id = $1 ORDER BY date, id", [
    id,
  ]);
  await db.execute("UPDATE transactions SET budget_id = NULL WHERE budget_id = $1", [id]);
  // Batas dan kategori bawaan ikut terhapus lewat ON DELETE CASCADE.
  await db.execute("DELETE FROM budgets WHERE id = $1", [id]);
  return { detachedIds: rows.map((row) => row.id) };
}

export async function loadBudgetOverview(db: Db, month: string): Promise<BudgetOverview> {
  const budgets = await loadBudgets(db);
  const totals = await db.select<{ budget_id: string; month: string; total: number }[]>(
    `SELECT budget_id, substr(date, 1, 7) AS month, SUM(amount) AS total FROM transactions
     WHERE budget_id IS NOT NULL AND ${COUNTED}
     GROUP BY budget_id, substr(date, 1, 7)`
  );
  const unassigned = await db.select<{ count: number; total: number }[]>(
    `SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total FROM transactions
     WHERE ${COUNTED} AND substr(date, 1, 7) = $1
       AND (budget_id IS NULL OR budget_id NOT IN (SELECT id FROM budgets))`,
    [month]
  );

  return {
    items: budgets.map((budget) => {
      const limit = limitForMonth(budget.limits, month);
      const spent = spentForMonth(budget.kind, totals.filter((row) => row.budget_id === budget.id), month);
      return { budget, limit, spent, remaining: limit - spent };
    }),
    unassigned: { count: unassigned[0]?.count ?? 0, total: unassigned[0]?.total ?? 0 },
  };
}

export type BudgetTransaction = { id: string; note: string; amount: number; date: string; category: string | null };

const LISTED = `SELECT transactions.id, transactions.note, transactions.amount, transactions.date, categories.name AS category
  FROM transactions LEFT JOIN categories ON categories.id = transactions.category_id`;

/** Pengeluaran bulan itu yang belum masuk anggaran mana pun, terbaru dulu. */
export async function loadUnassigned(db: Db, month: string): Promise<BudgetTransaction[]> {
  return db.select<BudgetTransaction[]>(
    `${LISTED}
     WHERE ${COUNTED} AND substr(transactions.date, 1, 7) = $1
       AND (transactions.budget_id IS NULL OR transactions.budget_id NOT IN (SELECT id FROM budgets))
     ORDER BY transactions.date DESC, transactions.id DESC`,
    [month]
  );
}

export async function loadBudgetTransactions(db: Db, budgetId: string, limit: number): Promise<BudgetTransaction[]> {
  return db.select<BudgetTransaction[]>(
    `${LISTED} WHERE transactions.budget_id = $1 AND transactions.type = 'expense'
     ORDER BY transactions.date DESC, transactions.id DESC LIMIT $2`,
    [budgetId, limit]
  );
}

export async function assignBudget(db: Db, transactionId: string, budgetId: string): Promise<void> {
  await db.execute("UPDATE transactions SET budget_id = $1 WHERE id = $2", [budgetId, transactionId]);
}

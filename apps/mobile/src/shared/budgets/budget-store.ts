import type { SQLiteDatabase } from "expo-sqlite";
import { generateId } from "@/lib/database/generate-id";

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

// Pasangan apps/desktop/src/shared/budgets/budget-store.ts. Antrean kirim diisi trigger SQLite (0020_budgets.ts).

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

export async function loadBudgets(db: SQLiteDatabase): Promise<Budget[]> {
  const budgets = await db.getAllAsync<{ id: string; name: string; kind: BudgetKind }>(
    "SELECT id, name, kind FROM budgets ORDER BY created_at, id"
  );
  const categories = await db.getAllAsync<{ budget_id: string; category_id: string }>(
    "SELECT budget_id, category_id FROM budget_categories ORDER BY id"
  );
  const limits = await db.getAllAsync<{ budget_id: string; month: string; amount: number; one_month: number }>(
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

export async function loadCategoryNodes(db: SQLiteDatabase): Promise<CategoryNode[]> {
  const rows = await db.getAllAsync<{ id: string; parent_id: string | null }>("SELECT id, parent_id FROM categories");
  return rows.map((row) => ({ id: row.id, parentId: row.parent_id }));
}

/** Pengeluaran bulan itu yang akan ikut masuk kalau "masukkan transaksi bulan ini" dipilih. */
export async function findBackfill(
  db: SQLiteDatabase,
  input: { id?: string; categoryIds: string[]; month: string }
): Promise<{ ids: string[]; total: number }> {
  const budgetId = input.id ?? "new-budget";
  const budgets = (await loadBudgets(db)).filter((budget) => budget.id !== budgetId);
  const rows = await db.getAllAsync<{
    id: string;
    amount: number;
    category_id: string | null;
    budget_id: string | null;
    date: string;
  }>(
    `SELECT id, amount, category_id, budget_id, date FROM transactions
     WHERE ${COUNTED} AND substr(date, 1, 7) = ? ORDER BY date, id`,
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

export async function saveBudget(
  db: SQLiteDatabase,
  input: SaveBudgetInput
): Promise<{ id: string; assignedIds: string[] }> {
  const budgets = await loadBudgets(db);
  const reason = checkBudgetRules(input, budgets);
  if (reason) throw new Error(reason);

  const existing = budgets.find((budget) => budget.id === input.id);
  const id = existing?.id ?? input.id ?? generateId();
  const name = input.name.trim();
  const limits = nextLimits(existing, input);
  let assignedIds: string[] = [];

  await db.withTransactionAsync(async () => {
    // Induk selalu di-UPDATE supaya updated_at naik walau yang berubah cuma batas atau kategorinya.
    if (existing) {
      await db.runAsync("UPDATE budgets SET name = ?, kind = ? WHERE id = ?", [name, input.kind, id]);
    } else {
      await db.runAsync("INSERT INTO budgets (id, name, kind) VALUES (?, ?, ?)", [id, name, input.kind]);
    }

    await db.runAsync("DELETE FROM budget_limits WHERE budget_id = ?", [id]);
    for (const limit of limits) {
      await db.runAsync(
        "INSERT INTO budget_limits (id, budget_id, month, amount, one_month) VALUES (?, ?, ?, ?, ?)",
        [generateId(), id, limit.month, limit.amount, limit.oneMonth ? 1 : 0]
      );
    }

    await db.runAsync("DELETE FROM budget_categories WHERE budget_id = ?", [id]);
    for (const categoryId of input.categoryIds) {
      await db.runAsync("INSERT INTO budget_categories (id, budget_id, category_id) VALUES (?, ?, ?)", [
        generateId(),
        id,
        categoryId,
      ]);
    }

    if (!input.includeMonthTransactions) return;

    assignedIds = (await findBackfill(db, { id, categoryIds: input.categoryIds, month: input.month })).ids;
    for (const transactionId of assignedIds) {
      await db.runAsync("UPDATE transactions SET budget_id = ? WHERE id = ?", [id, transactionId]);
    }
  });

  return { id, assignedIds };
}

export async function deleteBudget(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE transactions SET budget_id = NULL WHERE budget_id = ?", [id]);
    // Batas dan kategori bawaan ikut terhapus lewat ON DELETE CASCADE.
    await db.runAsync("DELETE FROM budgets WHERE id = ?", [id]);
  });
}

export async function loadBudgetOverview(db: SQLiteDatabase, month: string): Promise<BudgetOverview> {
  const budgets = await loadBudgets(db);
  const totals = await db.getAllAsync<{ budget_id: string; month: string; total: number }>(
    `SELECT budget_id, substr(date, 1, 7) AS month, SUM(amount) AS total FROM transactions
     WHERE budget_id IS NOT NULL AND ${COUNTED}
     GROUP BY budget_id, substr(date, 1, 7)`
  );
  const unassigned = await db.getFirstAsync<{ count: number; total: number }>(
    `SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total FROM transactions
     WHERE ${COUNTED} AND substr(date, 1, 7) = ?
       AND (budget_id IS NULL OR budget_id NOT IN (SELECT id FROM budgets))`,
    [month]
  );

  return {
    items: budgets.map((budget) => {
      const limit = limitForMonth(budget.limits, month);
      const spent = spentForMonth(budget.kind, totals.filter((row) => row.budget_id === budget.id), month);
      return { budget, limit, spent, remaining: limit - spent };
    }),
    unassigned: { count: unassigned?.count ?? 0, total: unassigned?.total ?? 0 },
  };
}

export type BudgetTransaction = { id: string; note: string; amount: number; date: string; category: string | null };

/** Pengeluaran bulan itu yang belum masuk anggaran mana pun, terbaru dulu. */
export async function loadUnassigned(db: SQLiteDatabase, month: string): Promise<BudgetTransaction[]> {
  return db.getAllAsync<BudgetTransaction>(
    `SELECT transactions.id, transactions.note, transactions.amount, transactions.date, categories.name AS category
     FROM transactions LEFT JOIN categories ON categories.id = transactions.category_id
     WHERE ${COUNTED} AND substr(transactions.date, 1, 7) = ?
       AND (transactions.budget_id IS NULL OR transactions.budget_id NOT IN (SELECT id FROM budgets))
     ORDER BY transactions.date DESC, transactions.id DESC`,
    [month]
  );
}

export async function assignBudget(db: SQLiteDatabase, transactionId: string, budgetId: string): Promise<void> {
  await db.runAsync("UPDATE transactions SET budget_id = ? WHERE id = ?", [budgetId, transactionId]);
}

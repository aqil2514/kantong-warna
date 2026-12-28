import type { Env } from "../../../../shared/env";

export type BudgetRow = {
  id: string;
  name: string;
  kind: "monthly" | "once";
  categoryIds: string[];
  limits: { month: string; amount: number; oneMonth: boolean }[];
  updatedAt: string | null;
  deletedAt: string | null;
};

export async function fetchBudgets(env: Env, filter: string, bind: unknown[]): Promise<BudgetRow[]> {
  const budgets = await env.DB.prepare(`SELECT id, name, kind, updated_at, deleted_at FROM budgets ${filter}`)
    .bind(...bind)
    .all<{ id: string; name: string; kind: "monthly" | "once"; updated_at: string | null; deleted_at: string | null }>();
  if (budgets.results.length === 0) return [];

  const owned = `WHERE budget_id IN (SELECT id FROM budgets ${filter})`;
  const categories = await env.DB.prepare(`SELECT budget_id, category_id FROM budget_categories ${owned} ORDER BY id`)
    .bind(...bind)
    .all<{ budget_id: string; category_id: string }>();
  const limits = await env.DB.prepare(
    `SELECT budget_id, month, amount, one_month FROM budget_limits ${owned} ORDER BY month, one_month`
  )
    .bind(...bind)
    .all<{ budget_id: string; month: string; amount: number; one_month: number }>();

  return budgets.results.map((budget) => ({
    id: budget.id,
    name: budget.name,
    kind: budget.kind,
    categoryIds: categories.results.filter((row) => row.budget_id === budget.id).map((row) => row.category_id),
    limits: limits.results
      .filter((row) => row.budget_id === budget.id)
      .map((row) => ({ month: row.month, amount: row.amount, oneMonth: row.one_month === 1 })),
    updatedAt: budget.updated_at,
    deletedAt: budget.deleted_at,
  }));
}

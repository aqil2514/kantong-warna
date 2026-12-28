import { getDb } from "@/lib/db";
import type { CloudSyncCredentials, PushUpsertResult } from "../worker-client";
import { pushBudget } from "../worker-client";

export async function pushBudgetRow(creds: CloudSyncCredentials, id: string): Promise<PushUpsertResult | null> {
  const db = await getDb();
  const rows = await db.select<{ id: string; name: string; kind: "monthly" | "once"; updated_at: string | null }[]>(
    "SELECT id, name, kind, updated_at FROM budgets WHERE id = $1",
    [id]
  );
  const row = rows[0];
  if (!row) return null;

  const categories = await db.select<{ id: string; category_id: string }[]>(
    "SELECT id, category_id FROM budget_categories WHERE budget_id = $1",
    [id]
  );
  const limits = await db.select<{ id: string; month: string; amount: number; one_month: number }[]>(
    "SELECT id, month, amount, one_month FROM budget_limits WHERE budget_id = $1",
    [id]
  );

  return pushBudget(creds, {
    id: row.id,
    name: row.name,
    kind: row.kind,
    categoryIds: categories.map((entry) => ({ id: entry.id, categoryId: entry.category_id })),
    limits: limits.map((limit) => ({
      id: limit.id,
      month: limit.month,
      amount: limit.amount,
      oneMonth: limit.one_month === 1,
    })),
    updatedAt: row.updated_at ?? undefined,
  });
}

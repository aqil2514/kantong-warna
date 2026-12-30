import type { Env } from "../../../../shared/env";
import type { RecurringPayload } from "../../../recurring/schema";

export type RecurringRow = Omit<RecurringPayload, "updatedAt"> & {
  updatedAt: string | null;
  deletedAt: string | null;
};

export async function fetchRecurringRules(env: Env, filter: string, bind: unknown[]): Promise<RecurringRow[]> {
  const rows = await env.DB.prepare(
    `SELECT id, type, amount, note, account_id AS accountId, transfer_account_id AS transferAccountId,
       category_id AS categoryId, budget_mode AS budgetMode, budget_id AS budgetId, frequency,
       start_date AS startDate, end_date AS endDate, next_date AS nextDate, mode, active,
       updated_at AS updatedAt, deleted_at AS deletedAt
     FROM recurring_rules ${filter}`
  )
    .bind(...bind)
    .all<Omit<RecurringRow, "active"> & { active: number }>();

  return rows.results.map((row) => ({ ...row, active: row.active === 1 }));
}

import type Database from "@tauri-apps/plugin-sql";

import { reportApplyError } from "./report-apply-error";
import type { SyncResponse } from "./types";
import { wins } from "./wins";

type Row = NonNullable<SyncResponse["recurringRules"]>[number];

export async function applyRecurringRow(db: Database, row: Row): Promise<void> {
  const rows = await db.select<{ updated_at: string | null }[]>("SELECT updated_at FROM recurring_rules WHERE id = $1", [
    row.id,
  ]);
  if (!wins(row.updatedAt, rows[0]?.updated_at ?? null)) return;

  try {
    if (row.deletedAt !== null) {
      await db.execute("DELETE FROM recurring_rules WHERE id = $1", [row.id]);
      return;
    }

    await db.execute(
      `INSERT INTO recurring_rules (id, type, amount, note, account_id, transfer_account_id, category_id, budget_mode,
         budget_id, frequency, start_date, end_date, next_date, mode, active, updated_at, deleted_at, sync_source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NULL, 'mcp')
       ON CONFLICT(id) DO UPDATE SET
         type = excluded.type, amount = excluded.amount, note = excluded.note, account_id = excluded.account_id,
         transfer_account_id = excluded.transfer_account_id, category_id = excluded.category_id,
         budget_mode = excluded.budget_mode, budget_id = excluded.budget_id, frequency = excluded.frequency,
         start_date = excluded.start_date, end_date = excluded.end_date, next_date = excluded.next_date,
         mode = excluded.mode, active = excluded.active, updated_at = excluded.updated_at, deleted_at = NULL,
         sync_source = 'mcp'`,
      [
        row.id,
        row.type,
        row.amount,
        row.note,
        row.accountId,
        row.transferAccountId,
        row.categoryId,
        row.budgetMode,
        row.budgetId,
        row.frequency,
        row.startDate,
        row.endDate,
        row.nextDate,
        row.mode,
        row.active ? 1 : 0,
        row.updatedAt,
      ]
    );
  } catch (error) {
    await reportApplyError(db, "recurring_rules", row.id, error);
  }
}

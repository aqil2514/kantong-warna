import type { Env } from "../../shared/env";
import type { SyncSource } from "../../shared/auth";
import { decideLww, nowText, resolveIncomingUpdatedAt } from "../../shared/lww";
import type { RecurringPayload } from "./schema";

export async function upsertRule(
  env: Env,
  payload: RecurringPayload,
  syncSource: SyncSource
): Promise<{ status: "ok" } | { status: "stale" }> {
  const existing = await env.DB.prepare("SELECT updated_at FROM recurring_rules WHERE id = ?1")
    .bind(payload.id)
    .first<{ updated_at: string | null }>();

  const decision = decideLww(resolveIncomingUpdatedAt(payload.updatedAt), existing?.updated_at ?? null);
  if (decision.outcome === "stale") return { status: "stale" };

  const values = [
    payload.type,
    payload.amount,
    payload.note,
    payload.accountId,
    payload.transferAccountId,
    payload.categoryId,
    payload.budgetMode,
    payload.budgetId,
    payload.frequency,
    payload.startDate,
    payload.endDate,
    payload.nextDate,
    payload.mode,
    payload.active ? 1 : 0,
    decision.updatedAt,
  ];

  // LWW menang membersihkan deleted_at juga, pola budgets/service.ts.
  const statement = existing
    ? env.DB.prepare(
        `UPDATE recurring_rules SET type = ?1, amount = ?2, note = ?3, account_id = ?4, transfer_account_id = ?5,
           category_id = ?6, budget_mode = ?7, budget_id = ?8, frequency = ?9, start_date = ?10, end_date = ?11,
           next_date = ?12, mode = ?13, active = ?14, updated_at = ?15, deleted_at = NULL
         WHERE id = ?16`
      ).bind(...values, payload.id)
    : env.DB.prepare(
        `INSERT INTO recurring_rules (type, amount, note, account_id, transfer_account_id, category_id, budget_mode,
           budget_id, frequency, start_date, end_date, next_date, mode, active, updated_at, id, created_at, sync_source)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)`
      ).bind(...values, payload.id, nowText(), syncSource);

  await statement.run();
  return { status: "ok" };
}

/** Soft delete. Transaksi yang sudah tercatat tidak disentuh. */
export async function deleteRule(env: Env, id: string): Promise<{ status: "ok" } | { status: "not_found" }> {
  const existing = await env.DB.prepare("SELECT id FROM recurring_rules WHERE id = ?1 AND deleted_at IS NULL")
    .bind(id)
    .first<{ id: string }>();
  if (!existing) return { status: "not_found" };

  await env.DB.prepare("UPDATE recurring_rules SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2")
    .bind(nowText(), id)
    .run();
  return { status: "ok" };
}

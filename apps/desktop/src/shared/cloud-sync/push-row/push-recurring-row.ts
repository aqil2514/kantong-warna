import { getDb } from "@/lib/db";
import { loadRule } from "@/shared/recurring/recurring-store";
import type { CloudSyncCredentials, PushUpsertResult } from "../worker-client";
import { pushRecurring } from "../worker-client";

export async function pushRecurringRow(creds: CloudSyncCredentials, id: string): Promise<PushUpsertResult | null> {
  const db = await getDb();
  const rule = await loadRule(db, id);
  if (!rule) return null;

  const rows = await db.select<{ updated_at: string | null }[]>("SELECT updated_at FROM recurring_rules WHERE id = $1", [id]);
  return pushRecurring(creds, { ...rule, updatedAt: rows[0]?.updated_at ?? undefined });
}

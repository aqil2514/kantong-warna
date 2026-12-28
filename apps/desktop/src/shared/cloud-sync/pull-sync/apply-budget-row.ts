import type Database from "@tauri-apps/plugin-sql";

import { reportApplyError } from "./report-apply-error";
import type { SyncResponse } from "./types";
import { upsertBudget } from "./upsert-budget";
import { wins } from "./wins";

// Transaksinya tetap ada, tanpa anggaran. updated_at dikembalikan: ini bukan perubahan dari pengguna, jadi tidak
// boleh mengalahkan versi cloud yang lebih baru (trigger updated_at akan menaikkannya).
async function detachBudget(db: Database, budgetId: string): Promise<void> {
  const linked = await db.select<{ id: string; updated_at: string | null }[]>(
    "SELECT id, updated_at FROM transactions WHERE budget_id = $1",
    [budgetId]
  );
  for (const transaction of linked) {
    await db.execute("UPDATE transactions SET budget_id = NULL WHERE id = $1", [transaction.id]);
    await db.execute("UPDATE transactions SET updated_at = $1 WHERE id = $2", [transaction.updated_at, transaction.id]);
  }
}

export async function applyBudgetRow(db: Database, row: NonNullable<SyncResponse["budgets"]>[number]): Promise<void> {
  const rows = await db.select<{ updated_at: string | null }[]>("SELECT updated_at FROM budgets WHERE id = $1", [row.id]);
  if (!wins(row.updatedAt, rows[0]?.updated_at ?? null)) return;

  try {
    if (row.deletedAt !== null) {
      await detachBudget(db, row.id);
      await db.execute("DELETE FROM budgets WHERE id = $1", [row.id]);
      return;
    }

    await upsertBudget(db, row);
  } catch (error) {
    // Sama alasan dengan applyRow: kategori yang dirujuk belum ter-pull.
    await reportApplyError(db, "budgets", row.id, error);
  }
}

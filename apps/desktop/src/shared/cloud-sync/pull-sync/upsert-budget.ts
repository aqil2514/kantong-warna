import type Database from "@tauri-apps/plugin-sql";

import { newId } from "@/lib/id";
import type { SyncResponse } from "./types";

export async function upsertBudget(db: Database, row: NonNullable<SyncResponse["budgets"]>[number]) {
  await db.execute(
    `INSERT INTO budgets (id, name, kind, updated_at, deleted_at, sync_source)
     VALUES ($1, $2, $3, $4, NULL, 'mcp')
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, kind = excluded.kind,
       updated_at = excluded.updated_at, deleted_at = NULL, sync_source = 'mcp'`,
    [row.id, row.name, row.kind, row.updatedAt]
  );

  await db.execute("DELETE FROM budget_limits WHERE budget_id = $1", [row.id]);
  for (const limit of row.limits) {
    await db.execute(
      "INSERT INTO budget_limits (id, budget_id, month, amount, one_month) VALUES ($1, $2, $3, $4, $5)",
      [newId(), row.id, limit.month, limit.amount, limit.oneMonth ? 1 : 0]
    );
  }

  await db.execute("DELETE FROM budget_categories WHERE budget_id = $1", [row.id]);
  for (const categoryId of row.categoryIds) {
    // Kategori hanya boleh satu anggaran: yang datang belakangan mengambilnya dari yang lama.
    await db.execute("DELETE FROM budget_categories WHERE category_id = $1", [categoryId]);
    await db.execute("INSERT INTO budget_categories (id, budget_id, category_id) VALUES ($1, $2, $3)", [
      newId(),
      row.id,
      categoryId,
    ]);
  }
}

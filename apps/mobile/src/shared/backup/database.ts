import type { SQLiteDatabase } from "expo-sqlite";
import { withApplyingPull } from "@/shared/cloud-sync/sync-state";
import type { BackupCounts, BackupData, Row } from "./types";

// Sama dengan apps/desktop/src-tauri/src/backup/database.rs: daftar tabel, urutan, dan aturan pulihkan.
// Tabel `cloud_sync_*` sengaja tidak ikut. Tabel yang tidak ada di Android dilewati.
export const DATA_TABLES = [
  "account_groups",
  "categories",
  "contacts",
  "labels",
  "accounts",
  "budgets",
  "budget_categories",
  "budget_limits",
  "transactions",
  "transaction_attachments",
  "category_periods",
  "category_period_categories",
  "debts",
  "debt_accounts",
  "debt_payments",
  "debt_amount_adjustments",
  "third_party_funds",
  "investment_accounts",
  "investment_purchases",
  "investment_sales",
  "forex_accounts",
  "forex_purchases",
  "forex_sales",
  "transaction_labels",
  "category_labels",
  "account_labels",
  "recurring_rules",
  "retailku_sync_field_mapping",
];

type Column = { name: string; notnull: number; dflt_value: string | null };

function columnsOf(db: SQLiteDatabase, table: string): Promise<Column[]> {
  return db.getAllAsync<Column>(`PRAGMA table_info("${table}")`);
}

export async function readData(db: SQLiteDatabase): Promise<BackupData> {
  const data: BackupData = { tables: {} };
  for (const table of DATA_TABLES) {
    if ((await columnsOf(db, table)).length === 0) continue;
    data.tables[table] = await db.getAllAsync<Row>(`SELECT * FROM "${table}"`);
  }
  return data;
}

const isDeleted = (row: Row) => row.deleted_at !== undefined && row.deleted_at !== null;

export function countsOf({ tables }: BackupData): BackupCounts {
  const count = (table: string) => (tables[table] ?? []).filter((row) => !isDeleted(row)).length;
  return {
    transactions: count("transactions"),
    accounts: count("accounts"),
    categories: count("categories"),
    budgets: count("budgets"),
    debts: count("debts"),
    attachments: count("transaction_attachments"),
  };
}

/** Bereskan baris yang induknya tidak ada, seperti yang akan dilakukan `ON DELETE` kalau foreign key aktif. */
async function cleanOrphans(db: SQLiteDatabase) {
  for (let pass = 0; pass < 10; pass++) {
    const violations = await db.getAllAsync<{ table: string; rowid: number | null; fkid: number }>(
      "PRAGMA foreign_key_check"
    );
    if (violations.length === 0) return;
    for (const violation of violations) {
      if (violation.rowid === null) continue;
      const keys = await db.getAllAsync<{ id: number; from: string; on_delete: string }>(
        `PRAGMA foreign_key_list("${violation.table}")`
      );
      const key = keys.find((item) => item.id === violation.fkid);
      if (!key) continue;
      const sql =
        key.on_delete === "SET NULL"
          ? `UPDATE "${violation.table}" SET "${key.from}" = NULL WHERE rowid = ?`
          : `DELETE FROM "${violation.table}" WHERE rowid = ?`;
      await db.runAsync(sql, [violation.rowid]);
    }
  }
  throw new Error("Data cadangan saling merujuk dengan cara yang tidak bisa dipulihkan");
}

async function replaceRows(db: SQLiteDatabase, data: BackupData): Promise<number> {
  let skipped = 0;
  for (const table of [...DATA_TABLES].reverse()) {
    if ((await columnsOf(db, table)).length > 0) await db.runAsync(`DELETE FROM "${table}"`);
  }

  const withAttachment = new Set((data.tables.transaction_attachments ?? []).map((row) => row.transaction_id));
  for (const table of DATA_TABLES) {
    const columns = await columnsOf(db, table);
    if (columns.length === 0) continue;
    const hasSoftDelete = columns.some((column) => column.name === "deleted_at");

    for (const source of data.tables[table] ?? []) {
      if (!hasSoftDelete && isDeleted(source)) continue;
      // Cadangan desktop tidak punya penanda lampiran milik Android.
      const row =
        table === "transactions" && source.has_attachment === undefined
          ? { ...source, has_attachment: withAttachment.has(source.id) ? 1 : 0 }
          : source;
      // Hanya kolom yang dikenal database ini. Nama kolom diambil dari skema, bukan dari file.
      const used = columns.filter((column) => {
        const value = row[column.name];
        if (value === undefined) return false;
        return !(value === null && column.notnull && column.dflt_value !== null);
      });
      if (used.length === 0) {
        skipped += 1;
        continue;
      }
      const names = used.map((column) => `"${column.name}"`).join(", ");
      const marks = used.map(() => "?").join(", ");
      try {
        await db.runAsync(
          `INSERT INTO "${table}" (${names}) VALUES (${marks})`,
          used.map((column) => row[column.name])
        );
      } catch {
        skipped += 1;
      }
    }
  }
  return skipped;
}

/**
 * Ganti seluruh data dalam satu transaksi. Antrean sync dikosongkan, URL Worker dilepas (sync mati),
 * dan checkpoint dihapus supaya kalau dinyalakan lagi seluruh data cloud ditarik ulang dan digabung.
 * Mengembalikan jumlah baris yang tidak bisa dipulihkan.
 */
export async function replaceData(db: SQLiteDatabase, data: BackupData): Promise<number> {
  await db.execAsync("PRAGMA foreign_keys = OFF");
  try {
    // Penanda "sedang apply" menahan trigger antrean sync selama baris diganti.
    return await withApplyingPull(db, async () => {
      let skipped = 0;
      await db.withTransactionAsync(async () => {
        // Antrean lama dikosongkan lebih dulu supaya pengiriman berkala tidak membaca data setengah jadi.
        await db.runAsync("DELETE FROM cloud_sync_queue");
        skipped = await replaceRows(db, data);
        await cleanOrphans(db);
        await db.execAsync(`
          UPDATE cloud_sync_state
            SET worker_url = NULL, checkpoint = NULL, attachment_checkpoint = NULL WHERE id = 1;
          DELETE FROM cloud_sync_queue;
          DELETE FROM cloud_sync_rejected_log;
        `);
      });
      return skipped;
    });
  } finally {
    await db.execAsync("PRAGMA foreign_keys = ON");
  }
}

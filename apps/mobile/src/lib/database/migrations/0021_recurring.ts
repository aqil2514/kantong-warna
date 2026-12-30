import type { SQLiteDatabase } from "expo-sqlite";

// Jadwal transaksi berulang + trigger updated_at/antrean sync + perluasan CHECK cloud_sync_queue
// (copy-and-rename, pola 0020). Aturan: docs/concept/aturan-berulang.md. Skema mengacu ke desktop
// (0060_recurring.sql) minus deleted_at/sync_source: mobile hard delete dan selalu bersumber 'pc'.
const NOT_APPLYING_PULL = "(SELECT applying_pull FROM cloud_sync_state WHERE id = 1) = 0";

function queueTrigger(name: string, event: "INSERT" | "UPDATE" | "DELETE", rowRef: string, op: "upsert" | "delete") {
  return `
    CREATE TRIGGER ${name}
    AFTER ${event} ON recurring_rules
    FOR EACH ROW WHEN ${NOT_APPLYING_PULL}
    BEGIN
      INSERT INTO cloud_sync_queue (table_name, row_id, op)
      VALUES ('recurring_rules', ${rowRef}, '${op}')
      ON CONFLICT (table_name, row_id)
      DO UPDATE SET op = '${op}', attempts = 0, last_error = NULL;
    END;
  `;
}

export async function up(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE recurring_rules (
        id TEXT PRIMARY KEY NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
        amount REAL NOT NULL CHECK (amount > 0),
        note TEXT NOT NULL,
        account_id TEXT NOT NULL,
        transfer_account_id TEXT,
        category_id TEXT,
        budget_mode TEXT NOT NULL DEFAULT 'auto' CHECK (budget_mode IN ('auto', 'manual')),
        budget_id TEXT,
        frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
        start_date TEXT NOT NULL,
        end_date TEXT,
        next_date TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'ask' CHECK (mode IN ('ask', 'auto')),
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT
      );

      CREATE TRIGGER trg_recurring_rules_updated_at_ins
      AFTER INSERT ON recurring_rules
      FOR EACH ROW WHEN NEW.updated_at IS NULL
      BEGIN
        UPDATE recurring_rules SET updated_at = datetime('now') WHERE id = NEW.id;
      END;

      CREATE TRIGGER trg_recurring_rules_updated_at_upd
      AFTER UPDATE ON recurring_rules
      FOR EACH ROW WHEN NEW.updated_at IS OLD.updated_at
      BEGIN
        UPDATE recurring_rules SET updated_at = datetime('now') WHERE id = NEW.id;
      END;

      CREATE TABLE cloud_sync_queue_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL CHECK (
          table_name IN (
            'account_groups', 'categories', 'contacts', 'accounts',
            'transactions', 'debts', 'debt_payments',
            'investment_accounts', 'investment_purchases', 'investment_sales',
            'category_periods', 'third_party_funds',
            'transaction_attachments', 'labels',
            'transaction_labels', 'category_labels', 'account_labels',
            'forex_accounts', 'forex_purchases', 'forex_sales',
            'budgets', 'recurring_rules'
          )
        ),
        row_id TEXT NOT NULL,
        op TEXT NOT NULL CHECK (op IN ('upsert', 'delete')),
        attempts INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        payload TEXT,
        UNIQUE (table_name, row_id)
      );

      INSERT INTO cloud_sync_queue_new (id, table_name, row_id, op, attempts, last_error, created_at, payload)
      SELECT id, table_name, row_id, op, attempts, last_error, created_at, payload FROM cloud_sync_queue;

      DROP TABLE cloud_sync_queue;
      PRAGMA legacy_alter_table = ON;
      ALTER TABLE cloud_sync_queue_new RENAME TO cloud_sync_queue;
      PRAGMA legacy_alter_table = OFF;
    `);

    await db.execAsync(
      [
        queueTrigger("trg_recurring_rules_queue_ins", "INSERT", "NEW.id", "upsert"),
        queueTrigger("trg_recurring_rules_queue_upd", "UPDATE", "NEW.id", "upsert"),
        queueTrigger("trg_recurring_rules_queue_del", "DELETE", "OLD.id", "delete"),
      ].join("")
    );
  });
}

import type { SQLiteDatabase } from "expo-sqlite";

// Tabel anggaran + transactions.budget_id + trigger updated_at/antrean sync + perluasan CHECK cloud_sync_queue
// (copy-and-rename, pola 0019). Aturan: docs/concept/aturan-anggaran.md. Skema mengacu ke desktop (0059_budgets.sql)
// minus deleted_at/sync_source: mobile hard delete dan selalu bersumber 'pc'.
// `transactions.budget_id` sengaja tanpa foreign key: saat pull, transaksi bisa tiba sebelum anggarannya.
const NOT_APPLYING_PULL = "(SELECT applying_pull FROM cloud_sync_state WHERE id = 1) = 0";

function enqueue(rowRef: string, op: "upsert" | "delete", keepDelete = false) {
  const guard = keepDelete ? " WHERE cloud_sync_queue.op <> 'delete'" : "";
  return `
      INSERT INTO cloud_sync_queue (table_name, row_id, op)
      VALUES ('budgets', ${rowRef}, '${op}')
      ON CONFLICT (table_name, row_id)
      DO UPDATE SET op = '${op}', attempts = 0, last_error = NULL${guard};`;
}

function queueTrigger(name: string, event: "INSERT" | "UPDATE" | "DELETE", table: string, body: string) {
  return `
    CREATE TRIGGER ${name}
    AFTER ${event} ON ${table}
    FOR EACH ROW WHEN ${NOT_APPLYING_PULL}
    BEGIN${body}
    END;
  `;
}

// Batas dan kategori bawaan dikirim di dalam payload anggarannya, jadi perubahannya mengantrekan induknya.
function childQueueTriggers(table: string) {
  return [
    queueTrigger(`trg_${table}_queue_ins`, "INSERT", table, enqueue("NEW.budget_id", "upsert", true)),
    queueTrigger(`trg_${table}_queue_upd`, "UPDATE", table, enqueue("NEW.budget_id", "upsert", true)),
    queueTrigger(`trg_${table}_queue_del`, "DELETE", table, enqueue("OLD.budget_id", "upsert", true)),
  ].join("");
}

export async function up(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE budgets (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('monthly', 'once')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT
      );

      CREATE TRIGGER trg_budgets_updated_at_ins
      AFTER INSERT ON budgets
      FOR EACH ROW WHEN NEW.updated_at IS NULL
      BEGIN
        UPDATE budgets SET updated_at = datetime('now') WHERE id = NEW.id;
      END;

      CREATE TRIGGER trg_budgets_updated_at_upd
      AFTER UPDATE ON budgets
      FOR EACH ROW WHEN NEW.updated_at IS OLD.updated_at
      BEGIN
        UPDATE budgets SET updated_at = datetime('now') WHERE id = NEW.id;
      END;

      CREATE TABLE budget_limits (
        id TEXT PRIMARY KEY NOT NULL,
        budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
        month TEXT NOT NULL,
        amount REAL NOT NULL CHECK (amount > 0),
        one_month INTEGER NOT NULL DEFAULT 0 CHECK (one_month IN (0, 1)),
        UNIQUE (budget_id, month, one_month)
      );

      CREATE TABLE budget_categories (
        id TEXT PRIMARY KEY NOT NULL,
        budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
        category_id TEXT NOT NULL UNIQUE REFERENCES categories(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_budget_categories_budget ON budget_categories(budget_id);

      ALTER TABLE transactions ADD COLUMN budget_id TEXT;
      CREATE INDEX idx_transactions_budget ON transactions(budget_id);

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
            'budgets'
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
        queueTrigger("trg_budgets_queue_ins", "INSERT", "budgets", enqueue("NEW.id", "upsert")),
        queueTrigger("trg_budgets_queue_upd", "UPDATE", "budgets", enqueue("NEW.id", "upsert")),
        queueTrigger("trg_budgets_queue_del", "DELETE", "budgets", enqueue("OLD.id", "delete")),
      ].join("")
    );
    await db.execAsync(childQueueTriggers("budget_limits"));
    await db.execAsync(childQueueTriggers("budget_categories"));
  });
}

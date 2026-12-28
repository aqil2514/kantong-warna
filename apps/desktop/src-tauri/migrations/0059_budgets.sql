-- Anggaran (docs/concept/aturan-anggaran.md): anggaran berdiri sendiri, punya riwayat batas dan kategori
-- bawaan, dan transaksi menunjuknya lewat `transactions.budget_id`.
--
-- `budget_id` sengaja TANPA foreign key: saat pull, transaksi bisa tiba sebelum anggarannya. Pelepasan saat
-- anggaran dihapus ditangani kode (budget-store.ts dan pull-sync).

CREATE TABLE budgets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('monthly', 'once')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT,
    sync_source TEXT NOT NULL DEFAULT 'pc' CHECK (sync_source IN ('pc', 'mcp'))
);

CREATE TRIGGER trg_budgets_updated_at
AFTER UPDATE ON budgets
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE budgets SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TABLE budget_limits (
    id TEXT PRIMARY KEY,
    budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    one_month INTEGER NOT NULL DEFAULT 0 CHECK (one_month IN (0, 1)),
    UNIQUE (budget_id, month, one_month)
);

CREATE TABLE budget_categories (
    id TEXT PRIMARY KEY,
    budget_id TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
    category_id TEXT NOT NULL UNIQUE REFERENCES categories(id) ON DELETE CASCADE
);

CREATE INDEX idx_budget_categories_budget ON budget_categories(budget_id);

ALTER TABLE transactions ADD COLUMN budget_id TEXT;
CREATE INDEX idx_transactions_budget ON transactions(budget_id);

-- 'budgets' ditambahkan ke CHECK antrean retry sync (pola 0055 dan 0058).
ALTER TABLE cloud_sync_queue RENAME TO cloud_sync_queue_old;

CREATE TABLE cloud_sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL CHECK (
        table_name IN (
            'transactions', 'accounts', 'account_groups', 'categories',
            'contacts', 'debts', 'debt_payments',
            'investment_accounts', 'investment_purchases', 'investment_sales',
            'transaction_attachments',
            'labels', 'transaction_labels', 'category_labels', 'account_labels',
            'third_party_funds', 'category_periods',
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

INSERT INTO cloud_sync_queue (id, table_name, row_id, op, attempts, last_error, created_at, payload)
    SELECT id, table_name, row_id, op, attempts, last_error, created_at, payload
    FROM cloud_sync_queue_old;

DROP TABLE cloud_sync_queue_old;

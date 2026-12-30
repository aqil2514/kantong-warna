-- Transaksi berulang (docs/concept/aturan-berulang.md): jadwal yang menghasilkan transaksi biasa saat jatuh tempo.
-- Rujukan ke akun, kategori, dan anggaran sengaja TANPA foreign key: saat pull, jadwal bisa tiba sebelum yang
-- dirujuk, dan yang sudah dihapus diperiksa saat jadwal dicatat.

CREATE TABLE recurring_rules (
    id TEXT PRIMARY KEY,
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
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT,
    sync_source TEXT NOT NULL DEFAULT 'pc' CHECK (sync_source IN ('pc', 'mcp'))
);

CREATE TRIGGER trg_recurring_rules_updated_at
AFTER UPDATE ON recurring_rules
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE recurring_rules SET updated_at = datetime('now') WHERE id = NEW.id;
END;

-- 'recurring_rules' ditambahkan ke CHECK antrean retry sync (pola 0059).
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

INSERT INTO cloud_sync_queue (id, table_name, row_id, op, attempts, last_error, created_at, payload)
    SELECT id, table_name, row_id, op, attempts, last_error, created_at, payload
    FROM cloud_sync_queue_old;

DROP TABLE cloud_sync_queue_old;

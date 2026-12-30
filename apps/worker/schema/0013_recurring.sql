-- Transaksi berulang (docs/concept/aturan-berulang.md), cermin migrasi desktop 0060_recurring.sql.
-- Rujukan ke akun, kategori, dan anggaran sengaja tanpa foreign key: jadwal bisa tiba sebelum yang dirujuk.
-- Worker hanya menyimpan dan meneruskan jadwalnya; transaksinya dibuat di perangkat.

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
    created_at TEXT NOT NULL,
    updated_at TEXT,
    deleted_at TEXT,
    sync_source TEXT NOT NULL DEFAULT 'pc' CHECK (sync_source IN ('pc', 'mcp'))
);

-- Anggaran (docs/concept/aturan-anggaran.md), cermin migrasi desktop 0059_budgets.sql.
-- `transactions.budget_id` sengaja tanpa foreign key: transaksi bisa tiba sebelum anggarannya.

CREATE TABLE budgets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('monthly', 'once')),
    created_at TEXT NOT NULL,
    updated_at TEXT,
    deleted_at TEXT,
    sync_source TEXT NOT NULL DEFAULT 'pc' CHECK (sync_source IN ('pc', 'mcp'))
);

-- Batas dan kategori bawaan dikirim bersama anggarannya dan selalu diganti seluruhnya.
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

# Tabel `budgets`, `budget_limits`, `budget_categories`

Anggaran yang berdiri sendiri, riwayat batasnya, dan kategori bawaannya. Transaksi menunjuk anggarannya lewat `transactions.budget_id`. Dibuat di `src/lib/database/migrations/0020_budgets.ts`. Aturan bisnisnya ada di [aturan-anggaran.md](../../../../docs/concept/aturan-anggaran.md).

## SQL final

```sql
CREATE TABLE budgets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('monthly', 'once')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);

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
```

## Kolom

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `budgets.id` | TEXT | ya | - | Primary key. |
| `budgets.name` | TEXT | ya | - | Nama anggaran. |
| `budgets.kind` | TEXT | ya | - | `monthly` (Tiap bulan) atau `once` (Sekali pakai), dibatasi `CHECK`. |
| `budgets.created_at` | TEXT | ya | `datetime('now')` | Waktu dibuat. |
| `budgets.updated_at` | TEXT | tidak | diisi trigger | Pembanding last-write-wins untuk sync. |
| `budget_limits.id` | TEXT | ya | - | Primary key. |
| `budget_limits.budget_id` | TEXT | ya | - | Anggaran pemiliknya, ikut terhapus bersama anggarannya. |
| `budget_limits.month` | TEXT | ya | - | Bulan `YYYY-MM` tempat batas ini mulai berlaku. |
| `budget_limits.amount` | REAL | ya | - | Batas, harus lebih dari 0. |
| `budget_limits.one_month` | INTEGER | ya | 0 | `1` = hanya berlaku di `month`, `0` = berlaku sampai ada catatan yang lebih baru. |
| `budget_categories.id` | TEXT | ya | - | Primary key. |
| `budget_categories.budget_id` | TEXT | ya | - | Anggaran pemiliknya, ikut terhapus bersama anggarannya. |
| `budget_categories.category_id` | TEXT | ya | - | Kategori bawaan. `UNIQUE`: satu kategori hanya milik satu anggaran. |

## Catatan

- Terpakai dan sisa dihitung on-the-fly dari `transactions`, tidak disimpan.
- Trigger mengisi `updated_at` dan `cloud_sync_queue`; perubahan batas atau kategori mengantrekan anggaran induknya.
- Mobile memakai hard delete (tanpa `deleted_at`/`sync_source`).
- Lihat juga [transaction.md](transaction.md) dan [category.md](category.md).

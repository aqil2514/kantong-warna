# Tabel `recurring_rules`

Jadwal transaksi berulang (gaji, tagihan, langganan). Saat jatuh tempo, jadwal menghasilkan baris biasa di `transactions`. Dibuat di migrasi `0060_recurring.sql`.

## SQL final

```sql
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
```

## Kolom

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | TEXT | ya | - | Primary key dari pembuat jadwal. |
| `type` | TEXT | ya | - | `income`, `expense`, atau `transfer`. |
| `amount` | REAL | ya | - | Nominal bawaan, harus lebih dari 0. |
| `note` | TEXT | ya | - | Nama jadwal, ikut jadi catatan transaksi. |
| `account_id` | TEXT | ya | - | Akun kas/bank sumber atau tujuan. |
| `transfer_account_id` | TEXT | tidak | - | Akun tujuan, hanya untuk transfer. |
| `category_id` | TEXT | tidak | - | Kategori, kosong untuk transfer. |
| `budget_mode` | TEXT | ya | `'auto'` | `auto` ikut kategori saat dicatat, `manual` memakai `budget_id`. |
| `budget_id` | TEXT | tidak | - | Anggaran pilihan; kosong dengan `manual` berarti tanpa anggaran. |
| `frequency` | TEXT | ya | - | `weekly`, `monthly`, atau `yearly`. |
| `start_date` | TEXT | ya | - | Tanggal pertama, `YYYY-MM-DD`; acuan ulangan. |
| `end_date` | TEXT | tidak | - | Tanggal terakhir, boleh kosong. |
| `next_date` | TEXT | ya | - | Jatuh tempo tertua yang belum dicatat atau dilewati. |
| `mode` | TEXT | ya | `'ask'` | `ask` tanya dulu, `auto` catat otomatis. |
| `active` | INTEGER | ya | `1` | `0` berarti dijeda. |
| `created_at` | TEXT | ya | `datetime('now')` | Waktu dibuat (UTC). |
| `updated_at` | TEXT | ya | `datetime('now')` | Dipakai sync untuk menentukan perubahan terbaru. |
| `deleted_at` | TEXT | tidak | - | Soft delete untuk sync. |
| `sync_source` | TEXT | ya | `'pc'` | Asal kiriman: `pc` atau `mcp`. |

## Catatan

- Rujukan ke akun, kategori, dan anggaran sengaja tanpa foreign key: saat sync, jadwal bisa tiba sebelum yang dirujuk. Akun diperiksa saat jadwal dicatat.
- Trigger memperbarui `updated_at` tiap baris diubah. Perubahan yang belum terkirim antre di `cloud_sync_queue`.
- Aturannya ada di [aturan-berulang.md](../../../../docs/concept/aturan-berulang.md).

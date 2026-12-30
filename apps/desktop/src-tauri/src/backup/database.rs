//! Membaca seluruh data ke bentuk cadangan dan menggantinya saat dipulihkan.
//! Tidak bergantung pada Tauri supaya bisa diuji sendiri.

use std::collections::HashMap;

use rusqlite::types::{Value as SqlValue, ValueRef};
use rusqlite::Connection;
use serde_json::{Number, Value};

use super::format::{Counts, Data, Row};

/// Tabel data pengguna, induk lebih dulu. `settings` (berisi token sync) dan tabel `cloud_sync_*`
/// sengaja tidak ikut.
pub const DATA_TABLES: &[&str] = &[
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

/// Tabel yang tidak dimiliki Android: memulihkan cadangan dari HP tidak boleh mengosongkannya.
const DESKTOP_ONLY_TABLES: &[&str] = &["debt_amount_adjustments", "retailku_sync_field_mapping"];

struct Column {
    name: String,
    required_with_default: bool,
}

fn columns_of(conn: &Connection, table: &str) -> Result<Vec<Column>, String> {
    let mut statement = conn
        .prepare(&format!("PRAGMA table_info(\"{table}\")"))
        .map_err(|e| e.to_string())?;
    let columns = statement
        .query_map([], |row| {
            let not_null: bool = row.get(3)?;
            let default: Option<String> = row.get(4)?;
            Ok(Column { name: row.get(1)?, required_with_default: not_null && default.is_some() })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    Ok(columns)
}

fn to_json(value: ValueRef<'_>) -> Value {
    match value {
        ValueRef::Null | ValueRef::Blob(_) => Value::Null,
        ValueRef::Integer(number) => Value::from(number),
        ValueRef::Real(number) => Number::from_f64(number).map_or(Value::Null, Value::Number),
        ValueRef::Text(text) => Value::String(String::from_utf8_lossy(text).into_owned()),
    }
}

fn to_sql(value: &Value) -> SqlValue {
    match value {
        Value::Null | Value::Array(_) | Value::Object(_) => SqlValue::Null,
        Value::Bool(flag) => SqlValue::Integer(i64::from(*flag)),
        Value::Number(number) => number
            .as_i64()
            .map(SqlValue::Integer)
            .unwrap_or_else(|| SqlValue::Real(number.as_f64().unwrap_or_default())),
        Value::String(text) => SqlValue::Text(text.clone()),
    }
}

fn read_table(conn: &Connection, table: &str) -> Result<Vec<Row>, String> {
    let mut statement = conn
        .prepare(&format!("SELECT * FROM \"{table}\""))
        .map_err(|e| e.to_string())?;
    let names: Vec<String> = statement.column_names().iter().map(|name| name.to_string()).collect();
    let mut rows = statement.query([]).map_err(|e| e.to_string())?;
    let mut result = Vec::new();
    while let Some(row) = rows.next().map_err(|e| e.to_string())? {
        let mut record = Row::new();
        for (index, name) in names.iter().enumerate() {
            record.insert(name.clone(), to_json(row.get_ref(index).map_err(|e| e.to_string())?));
        }
        result.push(record);
    }
    Ok(result)
}

pub fn snapshot(conn: &Connection) -> Result<Data, String> {
    let mut data = Data::default();
    for table in DATA_TABLES {
        if !columns_of(conn, table)?.is_empty() {
            data.tables.insert(table.to_string(), read_table(conn, table)?);
        }
    }
    Ok(data)
}

fn is_deleted(row: &Row) -> bool {
    row.get("deleted_at").is_some_and(|value| !value.is_null())
}

pub fn counts_of(data: &Data) -> Counts {
    let count = |table: &str| {
        data.tables
            .get(table)
            .map_or(0, |rows| rows.iter().filter(|row| !is_deleted(row)).count() as u64)
    };
    Counts {
        transactions: count("transactions"),
        accounts: count("accounts"),
        categories: count("categories"),
        budgets: count("budgets"),
        debts: count("debts"),
        attachments: count("transaction_attachments"),
    }
}

/// Jalankan di dalam transaksi: bereskan baris yang induknya tidak ada, seperti yang akan dilakukan
/// `ON DELETE` kalau foreign key aktif.
fn clean_orphans(conn: &Connection) -> Result<(), String> {
    for _ in 0..10 {
        let violations: Vec<(String, Option<i64>, i64)> = {
            let mut statement = conn.prepare("PRAGMA foreign_key_check").map_err(|e| e.to_string())?;
            let rows = statement
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(3)?)))
                .map_err(|e| e.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;
            rows
        };
        if violations.is_empty() {
            return Ok(());
        }
        let mut foreign_keys: HashMap<(String, i64), (String, String)> = HashMap::new();
        for (table, rowid, fk_id) in violations {
            let Some(rowid) = rowid else { continue };
            let key = (table.clone(), fk_id);
            if !foreign_keys.contains_key(&key) {
                let info = conn
                    .query_row(
                        "SELECT \"from\", on_delete FROM pragma_foreign_key_list(?1) WHERE id = ?2",
                        rusqlite::params![table, fk_id],
                        |row| Ok((row.get(0)?, row.get(1)?)),
                    )
                    .map_err(|e| e.to_string())?;
                foreign_keys.insert(key.clone(), info);
            }
            let (column, on_delete) = &foreign_keys[&key];
            let sql = if on_delete == "SET NULL" {
                format!("UPDATE \"{table}\" SET \"{column}\" = NULL WHERE rowid = ?1")
            } else {
                format!("DELETE FROM \"{table}\" WHERE rowid = ?1")
            };
            conn.execute(&sql, [rowid]).map_err(|e| e.to_string())?;
        }
    }
    Err("Data cadangan saling merujuk dengan cara yang tidak bisa dipulihkan".to_string())
}

fn replace_rows(conn: &Connection, data: &Data, from_android: bool) -> Result<u64, String> {
    let mut skipped = 0;
    for table in DATA_TABLES.iter().rev() {
        if from_android && DESKTOP_ONLY_TABLES.contains(table) {
            continue;
        }
        if !columns_of(conn, table)?.is_empty() {
            conn.execute(&format!("DELETE FROM \"{table}\""), [])
                .map_err(|e| e.to_string())?;
        }
    }
    for table in DATA_TABLES {
        let Some(rows) = data.tables.get(*table) else { continue };
        let columns = columns_of(conn, table)?;
        if columns.is_empty() {
            continue;
        }
        let has_soft_delete = columns.iter().any(|column| column.name == "deleted_at");
        for row in rows {
            if !has_soft_delete && is_deleted(row) {
                continue;
            }
            // Hanya kolom yang dikenal database ini. Nama kolom diambil dari skema, bukan dari file.
            let used: Vec<(&str, &Value)> = columns
                .iter()
                .filter_map(|column| {
                    let value = row.get(&column.name)?;
                    if value.is_null() && column.required_with_default {
                        return None;
                    }
                    Some((column.name.as_str(), value))
                })
                .collect();
            if used.is_empty() {
                skipped += 1;
                continue;
            }
            let names = used.iter().map(|(name, _)| format!("\"{name}\"")).collect::<Vec<_>>().join(", ");
            let marks = vec!["?"; used.len()].join(", ");
            let sql = format!("INSERT INTO \"{table}\" ({names}) VALUES ({marks})");
            let values = rusqlite::params_from_iter(used.iter().map(|(_, value)| to_sql(value)));
            if conn.prepare_cached(&sql).and_then(|mut s| s.execute(values)).is_err() {
                skipped += 1;
            }
        }
    }
    Ok(skipped)
}

/// Cloud sync dimatikan supaya data lama tidak langsung tertimpa data cloud. Checkpoint dihapus,
/// jadi kalau sync dinyalakan lagi seluruh data cloud ditarik ulang dan digabung.
fn disable_cloud_sync(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "INSERT INTO settings (key, value) VALUES ('cloud_sync_enabled', '0')
           ON CONFLICT(key) DO UPDATE SET value = excluded.value;
         DELETE FROM settings
           WHERE key IN ('cloud_sync_last_checkpoint', 'cloud_sync_attachments_checkpoint');
         DELETE FROM cloud_sync_queue;
         DELETE FROM cloud_sync_rejected_log;",
    )
    .map_err(|e| e.to_string())
}

/// Ganti seluruh data dalam satu transaksi. Mengembalikan jumlah baris yang tidak bisa dipulihkan.
pub fn restore(conn: &Connection, data: &Data, device: &str) -> Result<u64, String> {
    conn.execute_batch("PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;")
        .map_err(|e| e.to_string())?;
    let result = replace_rows(conn, data, device == "android").and_then(|skipped| {
        clean_orphans(conn)?;
        disable_cloud_sync(conn)?;
        Ok(skipped)
    });
    let end = if result.is_ok() { "COMMIT;" } else { "ROLLBACK;" };
    conn.execute_batch(end).map_err(|e| e.to_string())?;
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::backup::format::{self, Meta};

    fn database() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        for migration in crate::migrations::get() {
            conn.execute_batch(migration.sql).unwrap();
        }
        conn
    }

    fn seed(conn: &Connection) {
        conn.execute_batch(
            "INSERT INTO accounts (id, name, initial_balance, updated_at) VALUES ('a1', 'Dompet', 1000, '2026-12-01');
             INSERT INTO categories (id, name, type, updated_at) VALUES ('c1', 'Makan', 'expense', '2026-12-01');
             INSERT INTO transactions (id, type, amount, account_id, category_id, note, date, updated_at)
               VALUES ('t1', 'expense', 500, 'a1', 'c1', 'nasi', '2026-12-30T07:00', '2026-12-01');
             INSERT INTO transaction_attachments (id, transaction_id, file_path) VALUES ('f1', 't1', '/x/f1.jpg');",
        )
        .unwrap();
    }

    fn scalar(conn: &Connection, sql: &str) -> String {
        conn.query_row(sql, [], |row| row.get::<_, Option<String>>(0))
            .unwrap()
            .unwrap_or_else(|| "NULL".to_string())
    }

    #[test]
    fn restore_replaces_everything_and_turns_sync_off() {
        let source = database();
        seed(&source);
        let data = snapshot(&source).unwrap();
        let meta = Meta {
            version: format::FORMAT_VERSION,
            created_at: "2026-12-30T07:12:00+07:00".to_string(),
            device: "desktop".to_string(),
            reason: "manual".to_string(),
            counts: counts_of(&data),
            files: Vec::new(),
        };
        let mut bytes = Vec::new();
        format::write_backup(&mut bytes, &meta, &data, &[]).unwrap();
        let decoded = format::read_backup(&mut bytes.as_slice()).unwrap();
        assert_eq!(decoded.meta.counts.transactions, 1);

        let target = database();
        target
            .execute_batch(
                "INSERT INTO accounts (id, name, initial_balance) VALUES ('lama', 'Lama', 0);
                 INSERT INTO settings (key, value) VALUES ('cloud_sync_enabled', '1'),
                   ('cloud_sync_token', 'rahasia'), ('cloud_sync_last_checkpoint', '2026-12-29');",
            )
            .unwrap();

        assert_eq!(restore(&target, &decoded.data, "desktop").unwrap(), 0);

        assert_eq!(snapshot(&target).unwrap().tables, data.tables);
        assert_eq!(scalar(&target, "SELECT value FROM settings WHERE key = 'cloud_sync_enabled'"), "0");
        assert_eq!(scalar(&target, "SELECT value FROM settings WHERE key = 'cloud_sync_token'"), "rahasia");
        assert_eq!(
            scalar(&target, "SELECT MAX(value) FROM settings WHERE key = 'cloud_sync_last_checkpoint'"),
            "NULL"
        );
    }

    #[test]
    fn android_backup_keeps_desktop_only_history_and_cleans_orphans() {
        let conn = database();
        seed(&conn);
        conn.execute_batch(
            "INSERT INTO debts (id, type, amount, date) VALUES ('d1', 'payable', 100, '2026-12-01');
             INSERT INTO debt_amount_adjustments (id, debt_id, delta, date) VALUES ('adj', 'd1', 10, '2026-12-02');",
        )
        .unwrap();
        let mut data = snapshot(&conn).unwrap();
        data.tables.remove("debt_amount_adjustments");
        data.tables.get_mut("transactions").unwrap()[0].insert("category_id".into(), "tidak-ada".into());

        restore(&conn, &data, "android").unwrap();
        assert_eq!(scalar(&conn, "SELECT id FROM debt_amount_adjustments"), "adj");
        assert_eq!(scalar(&conn, "SELECT category_id FROM transactions"), "NULL");

        // Utangnya hilang dari cadangan: riwayat koreksinya ikut dibersihkan.
        data.tables.remove("debts");
        restore(&conn, &data, "android").unwrap();
        assert_eq!(scalar(&conn, "SELECT MAX(id) FROM debt_amount_adjustments"), "NULL");
    }

    /// Hanya jalan kalau variabel lingkungan diisi: uji silang dengan format Android.
    #[test]
    fn cross_platform_files() {
        if let Ok(path) = std::env::var("KW_WRITE") {
            let conn = database();
            seed(&conn);
            let data = snapshot(&conn).unwrap();
            let meta = Meta {
                version: format::FORMAT_VERSION,
                created_at: "2026-12-30T07:12:00+07:00".to_string(),
                device: "desktop".to_string(),
                reason: "manual".to_string(),
                counts: counts_of(&data),
                files: vec![format::FileEntry { id: "f1".into(), name: "f1.jpg".into(), size: 3 }],
            };
            let mut out = std::fs::File::create(path).unwrap();
            format::write_backup(&mut out, &meta, &data, &[vec![1, 2, 3]]).unwrap();
        }
        if let Ok(path) = std::env::var("KW_READ") {
            let mut input = std::io::BufReader::new(std::fs::File::open(path).unwrap());
            let backup = format::read_backup(&mut input).unwrap();
            let conn = database();
            assert_eq!(restore(&conn, &backup.data, &backup.meta.device).unwrap(), 0);
            assert_eq!(scalar(&conn, "SELECT note FROM transactions"), "nasi");
            assert_eq!(backup.blobs, vec![vec![1u8, 2, 3]]);
        }
    }
}

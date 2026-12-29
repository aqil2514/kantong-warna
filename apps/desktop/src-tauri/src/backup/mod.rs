//! Cadangkan, riwayat, dan pulihkan. Format di `format.rs`, isi database di `database.rs`.

mod database;
mod format;

use std::fs;
use std::io::BufReader;
use std::path::{Path, PathBuf};
use std::time::Duration;

use rusqlite::{Connection, OptionalExtension};
use serde::Serialize;
use tauri::Manager;

use crate::import::money_manager::command::app_db_path;
use format::{Counts, FileEntry, Meta};

const EXTENSION: &str = "kwbackup";
const FILE_PREFIX: &str = "KantongWarna-pc-";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    path: String,
    file_name: String,
    size_bytes: u64,
    created_at: String,
    device: String,
    reason: String,
    counts: Counts,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInspection {
    backup: BackupInfo,
    current: Counts,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreSummary {
    restored: Counts,
    skipped_rows: u64,
}

fn open_database(app: &tauri::AppHandle) -> Result<Connection, String> {
    let conn = Connection::open(app_db_path(app)?).map_err(|e| format!("Gagal membuka database: {e}"))?;
    conn.busy_timeout(Duration::from_secs(10)).map_err(|e| e.to_string())?;
    Ok(conn)
}

fn default_backup_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Gagal menemukan app data dir: {e}"))?;
    Ok(dir.join("backups"))
}

fn backup_dir(app: &tauri::AppHandle, folder: Option<String>) -> Result<PathBuf, String> {
    match folder.filter(|value| !value.trim().is_empty()) {
        Some(custom) => Ok(PathBuf::from(custom)),
        None => default_backup_dir(app),
    }
}

fn attachment_dir(app: &tauri::AppHandle, conn: &Connection) -> Result<PathBuf, String> {
    let custom: Option<String> = conn
        .query_row("SELECT value FROM settings WHERE key = 'attachment_folder'", [], |row| row.get(0))
        .optional()
        .map_err(|e| e.to_string())?
        .flatten();
    match custom.filter(|value: &String| !value.trim().is_empty()) {
        Some(dir) => Ok(PathBuf::from(dir)),
        None => {
            let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
            Ok(dir.join("attachments"))
        }
    }
}

fn info_of(path: &Path) -> Result<BackupInfo, String> {
    let file = fs::File::open(path).map_err(|e| format!("Gagal membuka file cadangan: {e}"))?;
    let size_bytes = file.metadata().map_err(|e| e.to_string())?.len();
    let meta = format::read_meta(&mut BufReader::new(file))?;
    Ok(BackupInfo {
        path: path.to_string_lossy().into_owned(),
        file_name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(),
        size_bytes,
        created_at: meta.created_at,
        device: meta.device,
        reason: meta.reason,
        counts: meta.counts,
    })
}

fn write_new_backup(conn: &Connection, dir: &Path, reason: &str) -> Result<BackupInfo, String> {
    let mut data = database::snapshot(conn)?;
    let mut files = Vec::new();
    let mut blobs = Vec::new();
    if let Some(rows) = data.tables.get_mut("transaction_attachments") {
        for row in rows {
            let (Some(id), Some(path)) = (
                row.get("id").and_then(|v| v.as_str()).map(str::to_string),
                row.get("file_path").and_then(|v| v.as_str()).map(str::to_string),
            ) else {
                continue;
            };
            let Some(name) = format::file_name_of(&path) else { continue };
            // Lampiran yang filenya sudah tidak ada tetap tercatat, hanya tanpa isi file.
            if let Ok(bytes) = fs::read(&path) {
                files.push(FileEntry { id, name, size: bytes.len() as u64 });
                blobs.push(bytes);
            }
        }
    }

    let now = chrono::Local::now();
    let meta = Meta {
        version: format::FORMAT_VERSION,
        created_at: now.to_rfc3339(),
        device: "desktop".to_string(),
        reason: reason.to_string(),
        counts: database::counts_of(&data),
        files,
    };

    fs::create_dir_all(dir).map_err(|e| format!("Gagal membuat folder cadangan: {e}"))?;
    let stamp = now.format("%Y%m%d-%H%M%S");
    let mut path = dir.join(format!("{FILE_PREFIX}{stamp}-{reason}.{EXTENSION}"));
    let mut attempt = 2;
    while path.exists() {
        path = dir.join(format!("{FILE_PREFIX}{stamp}-{attempt}-{reason}.{EXTENSION}"));
        attempt += 1;
    }

    // Tulis ke file sementara dulu supaya tidak pernah ada cadangan setengah jadi.
    let temporary = path.with_extension("tmp");
    let written = (|| {
        let mut out = std::io::BufWriter::new(fs::File::create(&temporary).map_err(|e| e.to_string())?);
        format::write_backup(&mut out, &meta, &data, &blobs)?;
        out.into_inner().map_err(|e| e.to_string())?.sync_all().map_err(|e| e.to_string())
    })();
    if let Err(error) = written.and_then(|()| fs::rename(&temporary, &path).map_err(|e| e.to_string())) {
        let _ = fs::remove_file(&temporary);
        return Err(format!("Gagal menulis cadangan: {error}"));
    }
    info_of(&path)
}

fn backups_in(dir: &Path) -> Vec<BackupInfo> {
    let Ok(entries) = fs::read_dir(dir) else { return Vec::new() };
    let mut backups: Vec<BackupInfo> = entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.extension().is_some_and(|ext| ext == EXTENSION))
        .filter_map(|path| info_of(&path).ok())
        .collect();
    backups.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    backups
}

/// Hanya cadangan otomatis buatan PC ini yang dibuang. Cadangan manual dan milik HP tidak disentuh.
fn prune(dir: &Path, reason: &str, keep: usize) {
    backups_in(dir)
        .into_iter()
        .filter(|backup| backup.reason == reason && backup.file_name.starts_with(FILE_PREFIX))
        .skip(keep.max(1))
        .for_each(|backup| {
            let _ = fs::remove_file(backup.path);
        });
}

#[tauri::command]
pub fn get_default_backup_dir(app: tauri::AppHandle) -> Result<String, String> {
    Ok(default_backup_dir(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn create_backup(
    app: tauri::AppHandle,
    folder: Option<String>,
    reason: String,
    keep: usize,
) -> Result<BackupInfo, String> {
    if reason != "auto" && reason != "manual" {
        return Err("Jenis cadangan tidak dikenal".to_string());
    }
    let dir = backup_dir(&app, folder)?;
    let info = write_new_backup(&open_database(&app)?, &dir, &reason)?;
    if reason == "auto" {
        prune(&dir, "auto", keep);
    }
    Ok(info)
}

#[tauri::command]
pub async fn list_backups(app: tauri::AppHandle, folder: Option<String>) -> Result<Vec<BackupInfo>, String> {
    Ok(backups_in(&backup_dir(&app, folder)?))
}

#[tauri::command]
pub async fn inspect_backup(app: tauri::AppHandle, path: String) -> Result<BackupInspection, String> {
    let backup = info_of(Path::new(&path))?;
    let current = database::counts_of(&database::snapshot(&open_database(&app)?)?);
    Ok(BackupInspection { backup, current })
}

#[tauri::command]
pub async fn restore_backup(
    app: tauri::AppHandle,
    path: String,
    folder: Option<String>,
    keep: usize,
) -> Result<RestoreSummary, String> {
    let file = fs::File::open(&path).map_err(|e| format!("Gagal membuka file cadangan: {e}"))?;
    let format::Backup { meta, mut data, blobs } = format::read_backup(&mut BufReader::new(file))?;

    let conn = open_database(&app)?;
    let dir = backup_dir(&app, folder)?;
    // Data sekarang disimpan dulu; kalau ini gagal, pemulihan tidak dijalankan.
    write_new_backup(&conn, &dir, "before-restore")?;

    // Lampiran ditulis ke folder lampiran perangkat ini, lalu path di baris diarahkan ke sana.
    let target = attachment_dir(&app, &conn)?;
    fs::create_dir_all(&target).map_err(|e| format!("Gagal membuat folder lampiran: {e}"))?;
    let mut contents = std::collections::HashMap::new();
    for (entry, blob) in meta.files.iter().zip(blobs) {
        contents.insert(entry.id.clone(), blob);
    }
    if let Some(rows) = data.tables.get_mut("transaction_attachments") {
        for row in rows {
            let id = row.get("id").and_then(|v| v.as_str()).unwrap_or_default().to_string();
            let name = row
                .get("file_path")
                .and_then(|v| v.as_str())
                .and_then(format::file_name_of)
                .ok_or_else(|| "Nama file lampiran di cadangan tidak valid".to_string())?;
            let mut destination = target.join(&name);
            if let Some(blob) = contents.get(&id) {
                // Jangan menimpa file lain yang kebetulan bernama sama.
                if fs::read(&destination).is_ok_and(|existing| &existing != blob) {
                    let safe_id = format::file_name_of(&id).unwrap_or_else(|| "lampiran".to_string());
                    destination = target.join(format!("{safe_id}-{name}"));
                }
                fs::write(&destination, blob).map_err(|e| format!("Gagal menulis lampiran: {e}"))?;
            }
            row.insert("file_path".to_string(), destination.to_string_lossy().into_owned().into());
        }
    }

    let skipped_rows = database::restore(&conn, &data, &meta.device)?;
    prune(&dir, "before-restore", keep);
    Ok(RestoreSummary { restored: database::counts_of(&data), skipped_rows })
}

/// Menulis hasil ekspor ke path yang dipilih lewat dialog simpan.
#[tauri::command]
pub async fn write_export_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    let path = PathBuf::from(path);
    let allowed = path
        .extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("csv") || ext.eq_ignore_ascii_case("xlsx"));
    if !allowed {
        return Err("Ekspor hanya bisa ke file .csv atau .xlsx".to_string());
    }
    fs::write(&path, bytes).map_err(|e| format!("Gagal menulis file ekspor: {e}"))
}

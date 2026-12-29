//! Format file cadangan `.kwbackup`, sama persis dengan versi Android
//! (`apps/mobile/src/shared/backup/format.ts`):
//!
//! `"KWBACKUP"` | u32 LE panjang meta | meta JSON | u32 LE panjang data | data JSON | isi file lampiran
//! (berurutan sesuai `meta.files`).

use std::collections::BTreeMap;
use std::io::{Read, Write};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

pub const MAGIC: &[u8; 8] = b"KWBACKUP";
pub const FORMAT_VERSION: u32 = 1;

/// Batas wajar supaya file rusak tidak membuat aplikasi mengalokasikan memori berlebihan.
const MAX_JSON_BYTES: u32 = 512 * 1024 * 1024;

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Counts {
    pub transactions: u64,
    pub accounts: u64,
    pub categories: u64,
    pub budgets: u64,
    pub debts: u64,
    pub attachments: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileEntry {
    /// Id baris `transaction_attachments`.
    pub id: String,
    pub name: String,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Meta {
    pub version: u32,
    pub created_at: String,
    /// `desktop` atau `android`.
    pub device: String,
    /// `auto`, `manual`, atau `before-restore`.
    pub reason: String,
    pub counts: Counts,
    pub files: Vec<FileEntry>,
}

pub type Row = Map<String, Value>;

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Data {
    pub tables: BTreeMap<String, Vec<Row>>,
}

fn write_block(out: &mut impl Write, bytes: &[u8]) -> Result<(), String> {
    let len = u32::try_from(bytes.len()).map_err(|_| "Data cadangan terlalu besar".to_string())?;
    out.write_all(&len.to_le_bytes()).map_err(|e| e.to_string())?;
    out.write_all(bytes).map_err(|e| e.to_string())
}

fn read_block(input: &mut impl Read) -> Result<Vec<u8>, String> {
    let mut len = [0u8; 4];
    input.read_exact(&mut len).map_err(|_| "File cadangan terpotong".to_string())?;
    let len = u32::from_le_bytes(len);
    if len > MAX_JSON_BYTES {
        return Err("File cadangan rusak".to_string());
    }
    let mut bytes = Vec::new();
    input
        .take(u64::from(len))
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() != len as usize {
        return Err("File cadangan terpotong".to_string());
    }
    Ok(bytes)
}

/// `blobs` harus berurutan sama dengan `meta.files`.
pub fn write_backup(out: &mut impl Write, meta: &Meta, data: &Data, blobs: &[Vec<u8>]) -> Result<(), String> {
    out.write_all(MAGIC).map_err(|e| e.to_string())?;
    write_block(out, &serde_json::to_vec(meta).map_err(|e| e.to_string())?)?;
    write_block(out, &serde_json::to_vec(data).map_err(|e| e.to_string())?)?;
    for blob in blobs {
        out.write_all(blob).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Hanya membaca meta, dipakai untuk daftar riwayat tanpa memuat seluruh file.
pub fn read_meta(input: &mut impl Read) -> Result<Meta, String> {
    let mut magic = [0u8; 8];
    input
        .read_exact(&mut magic)
        .map_err(|_| "Bukan file cadangan Kantong Warna".to_string())?;
    if &magic != MAGIC {
        return Err("Bukan file cadangan Kantong Warna".to_string());
    }
    let meta: Meta =
        serde_json::from_slice(&read_block(input)?).map_err(|_| "File cadangan rusak".to_string())?;
    if meta.version > FORMAT_VERSION {
        return Err("Cadangan dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi dulu.".to_string());
    }
    Ok(meta)
}

pub struct Backup {
    pub meta: Meta,
    pub data: Data,
    pub blobs: Vec<Vec<u8>>,
}

pub fn read_backup(input: &mut impl Read) -> Result<Backup, String> {
    let meta = read_meta(input)?;
    let data: Data =
        serde_json::from_slice(&read_block(input)?).map_err(|_| "File cadangan rusak".to_string())?;
    let mut blobs = Vec::with_capacity(meta.files.len());
    for file in &meta.files {
        let mut blob = Vec::new();
        input
            .take(file.size)
            .read_to_end(&mut blob)
            .map_err(|e| e.to_string())?;
        if blob.len() as u64 != file.size {
            return Err("File cadangan terpotong".to_string());
        }
        blobs.push(blob);
    }
    Ok(Backup { meta, data, blobs })
}

/// Nama file lampiran dari path mana pun (Windows, Linux, atau `file://` Android). Hanya nama file,
/// supaya isi cadangan tidak pernah bisa menentukan folder tujuan.
pub fn file_name_of(path: &str) -> Option<String> {
    let name = path.rsplit(['/', '\\']).next()?.trim();
    let invalid = name.is_empty()
        || name == "."
        || name == ".."
        || name.chars().any(|c| c.is_control() || "<>:\"|?*".contains(c));
    (!invalid).then(|| name.to_string())
}

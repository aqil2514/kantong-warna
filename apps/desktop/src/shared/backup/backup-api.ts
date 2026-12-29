import { invoke } from "@tauri-apps/api/core";

import type { BackupInfo, BackupInspection, RestoreSummary } from "./types";

// Perintah Rust di src-tauri/src/backup.

export function getDefaultBackupDir() {
  return invoke<string>("get_default_backup_dir");
}

export function createBackup(folder: string | null, reason: "auto" | "manual", keep: number) {
  return invoke<BackupInfo>("create_backup", { folder, reason, keep });
}

export function listBackups(folder: string | null) {
  return invoke<BackupInfo[]>("list_backups", { folder });
}

export function inspectBackup(path: string) {
  return invoke<BackupInspection>("inspect_backup", { path });
}

export function restoreBackup(path: string, folder: string | null, keep: number) {
  return invoke<RestoreSummary>("restore_backup", { path, folder, keep });
}

export function writeExportFile(path: string, bytes: Uint8Array) {
  return invoke<void>("write_export_file", { path, bytes: Array.from(bytes) });
}

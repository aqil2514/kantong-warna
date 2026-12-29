import type { BackupReason } from "./types";

// Aturan nama file cadangan, terpisah dari `storage.ts` supaya bisa diuji tanpa expo-file-system.

export const EXTENSION = ".kwbackup";
const FILE_PREFIX = "KantongWarna-hp-";

const two = (value: number) => String(value).padStart(2, "0");

export function backupFileName(reason: BackupReason, now = new Date()): string {
  const date = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}`;
  const time = `${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  return `${FILE_PREFIX}${date}-${time}-${reason}${EXTENSION}`;
}

/** Nama file memuat tanggal dan jam, jadi urutan nama sama dengan urutan waktu. */
export function staleNames(names: string[], reason: BackupReason, keep: number): string[] {
  return names
    .filter((name) => name.startsWith(FILE_PREFIX) && name.endsWith(`-${reason}${EXTENSION}`))
    .sort()
    .reverse()
    .slice(Math.max(keep, 1));
}

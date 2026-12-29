import { APP_LOCALE } from "@/lib/locale";
import type { BackupCounts, BackupInfo, BackupReason } from "@/shared/backup/types";

export const REASON_LABELS: Record<BackupReason, string> = {
  auto: "Otomatis",
  manual: "Manual",
  "before-restore": "Sebelum pulihkan",
};

export const COUNT_LABELS: [keyof BackupCounts, string][] = [
  ["transactions", "Transaksi"],
  ["accounts", "Akun"],
  ["categories", "Kategori"],
  ["budgets", "Anggaran"],
  ["debts", "Utang piutang"],
  ["attachments", "Foto lampiran"],
];

const number = new Intl.NumberFormat(APP_LOCALE, { maximumFractionDigits: 1 });

export function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${number.format(bytes / (1024 * 1024))} MB` : `${number.format(Math.ceil(bytes / 1024))} KB`;
}

export function formatBackupTime(createdAt: string, now = new Date()) {
  const date = new Date(createdAt);
  const time = new Intl.DateTimeFormat(APP_LOCALE, { hour: "2-digit", minute: "2-digit" }).format(date);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return `Hari ini, ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `Kemarin, ${time}`;
  const day = new Intl.DateTimeFormat(APP_LOCALE, { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  return `${day.format(date)}, ${time}`;
}

export function describeBackup(backup: BackupInfo) {
  const source = backup.device === "android" ? "HP" : "PC";
  return `${number.format(backup.counts.transactions)} transaksi · ${number.format(backup.counts.attachments)} foto · ${formatSize(backup.sizeBytes)} · dari ${source}`;
}

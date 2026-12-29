import type { BackupCounts, BackupReason } from "@/shared/backup/types";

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

export function formatBackupTime(createdAt: string, now = new Date()) {
  const date = new Date(createdAt);
  const time = date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return `Hari ini, ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `Kemarin, ${time}`;
  return `${date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}, ${time}`;
}

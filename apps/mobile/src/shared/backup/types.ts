export type BackupCounts = {
  transactions: number;
  accounts: number;
  categories: number;
  budgets: number;
  debts: number;
  attachments: number;
};

export type BackupReason = "auto" | "manual" | "before-restore";

export type BackupMeta = {
  version: number;
  createdAt: string;
  device: "desktop" | "android";
  reason: BackupReason;
  counts: BackupCounts;
  files: { id: string; name: string; size: number }[];
};

export type Row = Record<string, string | number | null>;
export type BackupData = { tables: Record<string, Row[]> };
export type Backup = { meta: BackupMeta; data: BackupData; blobs: Uint8Array[] };

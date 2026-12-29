export type BackupCounts = {
  transactions: number;
  accounts: number;
  categories: number;
  budgets: number;
  debts: number;
  attachments: number;
};

export type BackupReason = "auto" | "manual" | "before-restore";

export type BackupInfo = {
  path: string;
  fileName: string;
  sizeBytes: number;
  createdAt: string;
  device: "desktop" | "android";
  reason: BackupReason;
  counts: BackupCounts;
};

export type BackupInspection = { backup: BackupInfo; current: BackupCounts };

export type RestoreSummary = { restored: BackupCounts; skippedRows: number };

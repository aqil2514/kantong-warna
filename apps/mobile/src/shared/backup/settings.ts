import { File, Paths } from "expo-file-system";

export const KEEP_OPTIONS = [7, 14, 30] as const;

export type BackupSettings = {
  auto: boolean;
  /** Folder pilihan (SAF) tempat salinan cadangan ditulis. `null`: hanya di dalam aplikasi. */
  folderUri: string | null;
  keep: number;
  lastAutoDay: string | null;
};

const DEFAULTS: BackupSettings = { auto: true, folderUri: null, keep: 7, lastAutoDay: null };

// File terpisah dari database, supaya pengaturan ini tidak ikut berganti saat data dipulihkan.
const settingsFile = () => new File(Paths.document, "backup-settings.json");

export async function readBackupSettings(): Promise<BackupSettings> {
  const file = settingsFile();
  if (!file.exists) return DEFAULTS;
  try {
    return { ...DEFAULTS, ...(JSON.parse(await file.text()) as Partial<BackupSettings>) };
  } catch {
    return DEFAULTS;
  }
}

export async function writeBackupSettings(changes: Partial<BackupSettings>): Promise<BackupSettings> {
  const next = { ...(await readBackupSettings()), ...changes };
  const file = settingsFile();
  if (!file.exists) file.create();
  file.write(JSON.stringify(next));
  return next;
}

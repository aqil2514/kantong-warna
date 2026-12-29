import { getDb } from "@/lib/db";

// Disimpan di tabel `settings`, yang tidak ikut ke dalam cadangan.

export const KEEP_OPTIONS = [7, 14, 30] as const;

export type BackupSettings = {
  auto: boolean;
  /** `null` berarti folder bawaan di app data dir. */
  folder: string | null;
  keep: number;
  /** Tanggal lokal "YYYY-MM-DD" cadangan otomatis terakhir. */
  lastAutoDay: string | null;
};

const KEYS = {
  auto: "backup_auto",
  folder: "backup_folder",
  keep: "backup_keep",
  lastAutoDay: "backup_last_auto_day",
} as const;

export const backupSettingsQueryKey = ["settings", "backup"];

export async function readBackupSettings(): Promise<BackupSettings> {
  const db = await getDb();
  const rows = await db.select<{ key: string; value: string | null }[]>(
    "SELECT key, value FROM settings WHERE key IN ($1, $2, $3, $4)",
    Object.values(KEYS)
  );
  const get = (key: string) => rows.find((row) => row.key === key)?.value || null;
  const keep = Number(get(KEYS.keep));
  return {
    auto: get(KEYS.auto) !== "0",
    folder: get(KEYS.folder),
    keep: (KEEP_OPTIONS as readonly number[]).includes(keep) ? keep : KEEP_OPTIONS[0],
    lastAutoDay: get(KEYS.lastAutoDay),
  };
}

export async function writeBackupSettings(changes: Partial<BackupSettings>) {
  const db = await getDb();
  for (const [name, value] of Object.entries(changes) as [keyof BackupSettings, BackupSettings[keyof BackupSettings]][]) {
    const stored = typeof value === "boolean" ? (value ? "1" : "0") : value === null ? null : String(value);
    await db.execute(
      "INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [KEYS[name], stored]
    );
  }
}

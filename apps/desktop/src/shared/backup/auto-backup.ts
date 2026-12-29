import { getDb } from "@/lib/db";
import { createBackup } from "./backup-api";
import { readBackupSettings, writeBackupSettings } from "./backup-settings";

export function localDay(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Paling sering sekali sehari, dan tidak pernah mencadangkan data kosong. */
export async function runAutoBackup(now = new Date()): Promise<boolean> {
  const settings = await readBackupSettings();
  const today = localDay(now);
  if (!settings.auto || settings.lastAutoDay === today) return false;

  const db = await getDb();
  // Tanpa syarat ini, aplikasi yang baru dipasang atau datanya terhapus akan mendorong
  // cadangan yang masih berisi keluar dari riwayat.
  const [row] = await db.select<{ total: number }[]>("SELECT COUNT(*) AS total FROM transactions");
  if (!row || row.total === 0) return false;

  await createBackup(settings.folder, "auto", settings.keep);
  await writeBackupSettings({ lastAutoDay: today });
  return true;
}

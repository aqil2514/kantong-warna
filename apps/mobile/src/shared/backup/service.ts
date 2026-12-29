import { Directory, File, Paths } from "expo-file-system";
import type { SQLiteDatabase } from "expo-sqlite";
import { countsOf, readData, replaceData } from "./database";
import { decodeBackup, encodeBackup, fileNameOf, FORMAT_VERSION } from "./format";
import { readBackupSettings, writeBackupSettings } from "./settings";
import { prune, writeHistory, writeToFolder } from "./storage";
import { backupFileName } from "./storage-names";
import type { Backup, BackupCounts, BackupReason } from "./types";

async function buildBackup(db: SQLiteDatabase, reason: BackupReason): Promise<Backup> {
  const data = await readData(db);
  const files: Backup["meta"]["files"] = [];
  const blobs: Uint8Array[] = [];
  for (const row of data.tables.transaction_attachments ?? []) {
    const path = String(row.file_path ?? "");
    const name = fileNameOf(path);
    if (!name) continue;
    // Lampiran yang filenya sudah tidak ada tetap tercatat, hanya tanpa isi file.
    const file = new File(path);
    if (!file.exists) continue;
    const bytes = await file.bytes();
    files.push({ id: String(row.id), name, size: bytes.length });
    blobs.push(bytes);
  }
  const meta = {
    version: FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    device: "android" as const,
    reason,
    counts: countsOf(data),
    files,
  };
  return { meta, data, blobs };
}

export type CreateResult = { fileName: string; folderFailed: boolean };

export async function createBackup(db: SQLiteDatabase, reason: BackupReason): Promise<CreateResult> {
  const { folderUri, keep } = await readBackupSettings();
  const bytes = encodeBackup(await buildBackup(db, reason));
  const fileName = backupFileName(reason);
  writeHistory(fileName, bytes);

  let folderFailed = false;
  if (folderUri) {
    try {
      writeToFolder(folderUri, fileName, bytes);
    } catch {
      folderFailed = true;
    }
  }
  if (reason !== "manual") prune(reason, keep, folderUri);
  return { fileName, folderFailed };
}

export async function openBackup(uri: string): Promise<Backup> {
  return decodeBackup(await new File(uri).bytes());
}

export async function currentCounts(db: SQLiteDatabase): Promise<BackupCounts> {
  return countsOf(await readData(db));
}

/** Menulis lampiran ke folder lampiran HP ini dan mengarahkan `file_path` ke sana. */
function writeAttachments({ meta, data, blobs }: Backup) {
  const dir = new Directory(Paths.document, "transaction-attachments");
  if (!dir.exists) dir.create();
  const contents = new Map(meta.files.map((file, index) => [file.id, blobs[index]]));

  data.tables.transaction_attachments = (data.tables.transaction_attachments ?? []).map((row) => {
    const name = fileNameOf(String(row.file_path ?? ""));
    if (!name) throw new Error("Nama file lampiran di cadangan tidak valid");
    let target = new File(dir, name);
    const blob = contents.get(String(row.id));
    if (blob) {
      // Jangan menimpa file lain yang kebetulan bernama sama.
      if (target.exists && target.size !== blob.length) {
        target = new File(dir, `${fileNameOf(String(row.id)) ?? "lampiran"}-${name}`);
      }
      target.create({ overwrite: true });
      target.write(blob);
    }
    return { ...row, file_path: target.uri };
  });
}

export type RestoreResult = { skippedRows: number };

export async function restoreBackup(db: SQLiteDatabase, uri: string): Promise<RestoreResult> {
  const backup = await openBackup(uri);
  // Data sekarang disimpan dulu; kalau ini gagal, pemulihan tidak dijalankan.
  await createBackup(db, "before-restore");
  writeAttachments(backup);
  return { skippedRows: await replaceData(db, backup.data) };
}

export function localDay(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Paling sering sekali sehari, dan tidak pernah mencadangkan data kosong. */
export async function runAutoBackup(db: SQLiteDatabase, now = new Date()): Promise<boolean> {
  const settings = await readBackupSettings();
  const today = localDay(now);
  if (!settings.auto || settings.lastAutoDay === today) return false;
  const row = await db.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM transactions");
  if (!row || row.total === 0) return false;
  await createBackup(db, "auto");
  await writeBackupSettings({ lastAutoDay: today });
  return true;
}

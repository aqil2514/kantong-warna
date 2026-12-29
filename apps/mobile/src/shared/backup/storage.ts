import { Directory, File, Paths } from "expo-file-system";
import { decodeMeta, HEADER_BYTES, metaLength } from "./format";
import { EXTENSION, staleNames } from "./storage-names";
import type { BackupMeta, BackupReason } from "./types";

// Riwayat disimpan di dalam aplikasi (cepat dibaca). Kalau folder dipilih, salinannya juga ditulis ke sana
// supaya tetap ada saat aplikasi dihapus.

const MIME = "application/octet-stream";

export type BackupEntry = { uri: string; fileName: string; sizeBytes: number; meta: BackupMeta };

function historyDirectory(): Directory {
  const dir = new Directory(Paths.document, "backups");
  if (!dir.exists) dir.create();
  return dir;
}

export function writeHistory(fileName: string, bytes: Uint8Array): string {
  const file = new File(historyDirectory(), fileName);
  file.create({ overwrite: true });
  file.write(bytes);
  return file.uri;
}

export function writeToFolder(folderUri: string, fileName: string, bytes: Uint8Array, mime = MIME) {
  const file = new Directory(folderUri).createFile(fileName, mime);
  file.write(bytes);
}

function readMeta(file: File): BackupMeta {
  const handle = file.open();
  try {
    const length = metaLength(handle.readBytesSync(HEADER_BYTES));
    return decodeMeta(handle.readBytesSync(length));
  } finally {
    handle.close();
  }
}

export function listBackups(): BackupEntry[] {
  const entries: BackupEntry[] = [];
  for (const item of historyDirectory().list()) {
    if (!(item instanceof File) || !item.name.endsWith(EXTENSION)) continue;
    try {
      entries.push({ uri: item.uri, fileName: item.name, sizeBytes: item.size ?? 0, meta: readMeta(item) });
    } catch {
      // File rusak atau setengah jadi tidak ditampilkan.
    }
  }
  return entries.sort((a, b) => b.meta.createdAt.localeCompare(a.meta.createdAt));
}

/** Membuang cadangan otomatis lama buatan HP ini. Cadangan manual dan milik PC tidak disentuh. */
export function prune(reason: BackupReason, keep: number, folderUri: string | null) {
  const directories = [historyDirectory()];
  if (folderUri) directories.push(new Directory(folderUri));
  for (const directory of directories) {
    try {
      const files = directory.list().filter((item): item is File => item instanceof File);
      const stale = new Set(staleNames(files.map((file) => file.name), reason, keep));
      for (const file of files) if (stale.has(file.name)) file.delete();
    } catch {
      // Izin folder bisa sudah dicabut; cadangan baru tetap aman di dalam aplikasi.
    }
  }
}

import { concatBytes } from "./export/zip";
import type { Backup, BackupData, BackupMeta } from "./types";

// Format file cadangan `.kwbackup`, sama persis dengan versi desktop
// (apps/desktop/src-tauri/src/backup/format.rs):
// "KWBACKUP" | u32 LE panjang meta | meta JSON | u32 LE panjang data | data JSON | isi file lampiran
// (berurutan sesuai meta.files).

const MAGIC = "KWBACKUP";
export const FORMAT_VERSION = 1;
export const HEADER_BYTES = MAGIC.length + 4;

function block(bytes: Uint8Array): Uint8Array[] {
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, bytes.length, true);
  return [length, bytes];
}

export function encodeBackup({ meta, data, blobs }: Backup): Uint8Array {
  const encoder = new TextEncoder();
  return concatBytes([
    encoder.encode(MAGIC),
    ...block(encoder.encode(JSON.stringify(meta))),
    ...block(encoder.encode(JSON.stringify(data))),
    ...blobs,
  ]);
}

/** Panjang blok meta, dibaca dari 12 byte pertama file. */
export function metaLength(header: Uint8Array): number {
  const magic = String.fromCharCode(...header.subarray(0, MAGIC.length));
  if (header.length < HEADER_BYTES || magic !== MAGIC) throw new Error("Bukan file cadangan Kantong Warna");
  return new DataView(header.buffer, header.byteOffset).getUint32(MAGIC.length, true);
}

function parseJson<T>(bytes: Uint8Array): T {
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    throw new Error("File cadangan rusak");
  }
}

export function decodeMeta(bytes: Uint8Array): BackupMeta {
  const meta = parseJson<BackupMeta>(bytes);
  if (meta.version > FORMAT_VERSION) {
    throw new Error("Cadangan dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi dulu.");
  }
  return meta;
}

export function decodeBackup(bytes: Uint8Array): Backup {
  let offset = HEADER_BYTES;
  const take = (size: number) => {
    if (offset + size > bytes.length) throw new Error("File cadangan terpotong");
    const part = bytes.subarray(offset, offset + size);
    offset += size;
    return part;
  };

  const meta = decodeMeta(take(metaLength(bytes.subarray(0, HEADER_BYTES))));
  const size = take(4);
  const data = parseJson<BackupData>(take(new DataView(size.buffer, size.byteOffset).getUint32(0, true)));
  return { meta, data, blobs: meta.files.map((file) => take(file.size)) };
}

/**
 * Nama file lampiran dari path mana pun (Windows, Linux, atau `file://`). Hanya nama file,
 * supaya isi cadangan tidak pernah bisa menentukan folder tujuan.
 */
export function fileNameOf(path: string): string | null {
  const name = path.split(/[/\\]/).pop()?.trim() ?? "";
  if (!name || name === "." || name === ".." || /[\u0000-\u001f<>:"|?*]/.test(name)) return null;
  return name;
}

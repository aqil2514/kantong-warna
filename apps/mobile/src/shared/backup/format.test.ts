import { describe, expect, it } from "vitest";
import { decodeBackup, encodeBackup, fileNameOf } from "./format";
import { staleNames } from "./storage-names";
import type { Backup } from "./types";

const backup: Backup = {
  meta: {
    version: 1,
    createdAt: "2026-12-30T07:12:00+07:00",
    device: "android",
    reason: "manual",
    counts: { transactions: 1, accounts: 0, categories: 0, budgets: 0, debts: 0, attachments: 2 },
    files: [
      { id: "a", name: "a.jpg", size: 3 },
      { id: "b", name: "b.pdf", size: 2 },
    ],
  },
  data: { tables: { transactions: [{ id: "t1", note: "Nasi uduk ☕", amount: 12000 }] } },
  blobs: [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])],
};

describe("format cadangan", () => {
  it("membaca kembali persis yang ditulis", () => {
    const decoded = decodeBackup(encodeBackup(backup));
    expect(decoded.meta).toEqual(backup.meta);
    expect(decoded.data).toEqual(backup.data);
    expect(decoded.blobs.map((blob) => Array.from(blob))).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
  });

  it("menolak file lain, file terpotong, dan versi lebih baru", () => {
    expect(() => decodeBackup(new TextEncoder().encode("bukan cadangan apa pun"))).toThrow("Bukan file cadangan");
    const bytes = encodeBackup(backup);
    expect(() => decodeBackup(bytes.subarray(0, bytes.length - 1))).toThrow("terpotong");
    const newer = { ...backup, meta: { ...backup.meta, version: 2 } };
    expect(() => decodeBackup(encodeBackup(newer))).toThrow("lebih baru");
  });

  it("hanya mengambil nama file dari path lampiran", () => {
    expect(fileNameOf("C:\\Users\\a\\attachments\\x.jpg")).toBe("x.jpg");
    expect(fileNameOf("file:///data/transaction-attachments/y.png")).toBe("y.png");
    expect(fileNameOf("../../..")).toBeNull();
    expect(fileNameOf("folder/")).toBeNull();
  });
});

describe("pembersihan cadangan otomatis", () => {
  it("hanya memilih cadangan otomatis HP yang paling lama", () => {
    const names = [
      "KantongWarna-hp-20261201-070000-auto.kwbackup",
      "KantongWarna-hp-20261203-070000-auto.kwbackup",
      "KantongWarna-hp-20261202-070000-auto.kwbackup",
      "KantongWarna-hp-20261101-070000-manual.kwbackup",
      "KantongWarna-pc-20261101-070000-auto.kwbackup",
      "foto.jpg",
    ];
    expect(staleNames(names, "auto", 2)).toEqual(["KantongWarna-hp-20261201-070000-auto.kwbackup"]);
  });
});

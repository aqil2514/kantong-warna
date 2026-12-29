import { describe, expect, it } from "vitest";

import { toCsv } from "./csv";
import { buildSheets, exportFileName, periodPrefix } from "./export-data";
import type { ExportOptions, Query } from "./types";
import { toXlsx } from "./xlsx";
import { crc32 } from "./zip";

const today = new Date(2026, 11, 30);
const options: ExportOptions = { format: "xlsx", period: "month", includeBalances: true, includeDebts: true };

describe("ekspor", () => {
  it("menentukan periode dan nama file", () => {
    expect(periodPrefix("month", today)).toBe("2026-12");
    expect(periodPrefix("year", today)).toBe("2026");
    expect(periodPrefix("all", today)).toBeNull();
    expect(exportFileName(options, today)).toBe("KantongWarna-transaksi-2026-12.xlsx");
  });

  it("menambah lembar hanya untuk Excel", async () => {
    const calls: string[][] = [];
    const query: Query = async (_sql, params) => {
      calls.push(params);
      return [];
    };
    expect((await buildSheets(query, options, today)).map((s) => s.name)).toEqual([
      "Transaksi",
      "Saldo akun",
      "Utang piutang",
    ]);
    expect(calls[0]).toEqual(["7", "2026-12"]);
    expect(await buildSheets(query, { ...options, format: "csv" }, today)).toHaveLength(1);
  });

  it("menulis CSV yang aman dibuka di spreadsheet", () => {
    const csv = toCsv({ name: "x", rows: [["Catatan", "Jumlah"], ['=1+1;"a"', -5], [null, 0]] });
    expect(csv).toBe('\uFEFFCatatan;Jumlah\r\n"\'=1+1;""a""";-5\r\n;0\r\n');
  });

  it("membuat arsip xlsx dengan CRC yang benar", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const bytes = toXlsx([{ name: "Transaksi", rows: [["A & B", 1]] }]);
    expect(Array.from(bytes.subarray(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(new TextDecoder().decode(bytes)).toContain("A &amp; B");
  });
});

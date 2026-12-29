import { toCsv } from "./csv";
import { buildSheets, exportFileName } from "./export-data";
import type { ExportOptions, Query } from "./types";
import { toXlsx } from "./xlsx";

export type ExportFile = { fileName: string; bytes: Uint8Array };

export async function buildExport(query: Query, options: ExportOptions, today = new Date()): Promise<ExportFile> {
  const sheets = await buildSheets(query, options, today);
  const bytes = options.format === "csv" ? new TextEncoder().encode(toCsv(sheets[0])) : toXlsx(sheets);
  return { fileName: exportFileName(options, today), bytes };
}

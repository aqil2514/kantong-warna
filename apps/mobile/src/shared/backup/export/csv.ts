import type { Cell, Sheet } from "./types";

// Titik koma, karena Excel dengan pengaturan wilayah Indonesia memakainya sebagai pemisah kolom.
const SEPARATOR = ";";

function csvCell(value: Cell): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  // Teks yang diawali = + - @ bisa dibaca spreadsheet sebagai rumus.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(sheet: Sheet): string {
  // BOM supaya Excel membaca UTF-8 dengan benar.
  return "\uFEFF" + sheet.rows.map((row) => row.map(csvCell).join(SEPARATOR)).join("\r\n") + "\r\n";
}

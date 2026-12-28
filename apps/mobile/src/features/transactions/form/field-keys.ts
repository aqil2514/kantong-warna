// Tombol keypad untuk kolom angka berdesimal (unit dan kurs valas). Nilai disimpan sebagai string
// dengan titik sebagai desimal ("1234.5"), sama dengan keluaran parseDecimalInput.
const MAX_LENGTH = 12;

export function applyFieldKey(raw: string, key: string): string {
  if (key === "back") return raw.slice(0, -1);
  if (key === "clear") return "";
  if (key === ".") return raw.includes(".") ? raw : `${raw || "0"}.`;
  if (!/^\d+$/.test(key)) return raw;
  return `${raw}${key}`.replace(/^0+(?=\d)/, "").slice(0, MAX_LENGTH);
}

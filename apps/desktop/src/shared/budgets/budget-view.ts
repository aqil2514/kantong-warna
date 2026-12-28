// Hitungan tampilan anggaran. File ini disalin di desktop dan mobile.

const COLORS = ["#7c5cff", "#ff7a59", "#3fa9f5", "#22b88f", "#f0a417", "#f25c9b", "#16a6a0"];
const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** "560rb", "1,55 jt". Untuk kartu; nominal penuh tetap dipakai di ringkasan dan form. */
export function formatShort(amount: number): string {
  const value = Math.abs(amount);
  const trim = (n: number, digits: number) => String(Number(n.toFixed(digits))).replace(".", ",");
  if (value >= 999_500) return `${trim(value / 1_000_000, 2)} jt`;
  if (value >= 10_000) return `${trim(value / 1000, 0)}rb`;
  if (value >= 1000) return `${trim(value / 1000, 1)}rb`;
  return trim(value, 0);
}

export function remainingLabel(remaining: number): string {
  return `${remaining < 0 ? "Lewat" : "Sisa"} ${formatShort(remaining)}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return `${MONTHS[index - 1]} ${year}`;
}

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Posisi hari ini di dalam bulan, 0-100. null kalau bukan bulan berjalan. */
export function todayPercent(month: string, now = new Date()): number | null {
  if (month !== currentMonth(now)) return null;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.round((now.getDate() / days) * 100);
}

export function usedPercent(spent: number, limit: number): number {
  return limit > 0 ? Math.round((spent / limit) * 100) : 0;
}

export function summarizeMonthly(items: { budget: { kind: "monthly" | "once" }; limit: number; spent: number }[]) {
  const monthly = items.filter((item) => item.budget.kind === "monthly");
  const limit = monthly.reduce((sum, item) => sum + item.limit, 0);
  const spent = monthly.reduce((sum, item) => sum + item.spent, 0);
  return { count: monthly.length, limit, spent, remaining: limit - spent, percent: usedPercent(spent, limit) };
}

// Sama dengan ubin kategori di HP: emoji di depan nama jadi ikon, tanpa emoji pakai huruf pertama.
export function budgetGlyph(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  if (rest.length > 0 && (first.codePointAt(0) ?? 0) >= 0x2190) return first;
  return (Array.from(name.trim())[0] ?? "?").toUpperCase();
}

export function budgetColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return COLORS[hash % COLORS.length];
}

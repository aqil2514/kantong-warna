// Aturan transaksi berulang: docs/concept/aturan-berulang.md. File ini sama persis di apps/desktop dan
// apps/mobile (src/shared/recurring/), beserta test-nya. Ubah keduanya bersamaan.

export type RecurringType = "income" | "expense" | "transfer";
export type Frequency = "weekly" | "monthly" | "yearly";
export type RecurringMode = "ask" | "auto";
export type BudgetMode = "auto" | "manual";

export type RecurringRule = {
  id: string;
  type: RecurringType;
  amount: number;
  note: string;
  accountId: string;
  transferAccountId: string | null;
  categoryId: string | null;
  budgetMode: BudgetMode;
  budgetId: string | null;
  frequency: Frequency;
  /** Tanggal pertama "YYYY-MM-DD". Menentukan hari, tanggal, atau tanggal-bulan pengulangan. */
  startDate: string;
  endDate: string | null;
  /** Jatuh tempo tertua yang belum dicatat atau dilewati. */
  nextDate: string;
  mode: RecurringMode;
  active: boolean;
};

export type RecurringInput = Omit<RecurringRule, "id" | "nextDate" | "active"> & { id?: string };

/** Batas jatuh tempo terlewat yang diproses sekaligus, supaya jadwal lama tidak membuat ribuan transaksi. */
export const MAX_DUE = 60;

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const pad = (value: number) => String(value).padStart(2, "0");

function parts(date: string): [number, number, number] {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return [year, month, day];
}

const toUtc = (date: string) => {
  const [year, month, day] = parts(date);
  return Date.UTC(year, month - 1, day);
};

const fromUtc = (time: number) => {
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

/** Tanggal hari ini menurut jam perangkat. */
export function localDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * 86_400_000);
}

/** Jatuh tempo ke-n (0 = tanggal pertama). Tanggal 29-31 jatuh di hari terakhir bulan yang lebih pendek. */
export function occurrenceAt(start: string, frequency: Frequency, index: number): string {
  if (frequency === "weekly") return addDays(start, index * 7);
  const [year, month, day] = parts(start);
  const months = (month - 1) + index * (frequency === "monthly" ? 1 : 12);
  const targetYear = year + Math.floor(months / 12);
  const targetMonth = months % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return `${targetYear}-${pad(targetMonth + 1)}-${pad(Math.min(day, lastDay))}`;
}

/** Jatuh tempo pertama yang tidak lebih awal dari `from`. */
export function firstOnOrAfter(start: string, frequency: Frequency, from: string): string {
  if (from <= start) return start;
  const [startYear, startMonth] = parts(start);
  const [year, month] = parts(from);
  let index =
    frequency === "weekly"
      ? Math.floor(daysBetween(start, from) / 7)
      : frequency === "monthly"
        ? (year - startYear) * 12 + (month - startMonth)
        : year - startYear;
  index = Math.max(0, index - 1);
  while (occurrenceAt(start, frequency, index) < from) index += 1;
  return occurrenceAt(start, frequency, index);
}

export function occurrenceAfter(start: string, frequency: Frequency, date: string): string {
  return firstOnOrAfter(start, frequency, addDays(date, 1));
}

export function isFinished(rule: Pick<RecurringRule, "endDate" | "nextDate">): boolean {
  return rule.endDate !== null && rule.nextDate > rule.endDate;
}

/** Jatuh tempo yang belum ditangani sampai `today`, tertua dulu. */
export function dueDates(rule: RecurringRule, today: string): string[] {
  if (!rule.active) return [];
  const limit = rule.endDate !== null && rule.endDate < today ? rule.endDate : today;
  const dates: string[] = [];
  let date = rule.nextDate;
  while (date <= limit && dates.length < MAX_DUE) {
    dates.push(date);
    date = occurrenceAfter(rule.startDate, rule.frequency, date);
  }
  return dates;
}

export type DueItem = {
  rule: RecurringRule;
  /** Jatuh tempo tertua; yang lain menyusul setelah yang ini ditangani. */
  date: string;
  /** Berapa jatuh tempo lain setelah `date` yang juga sudah lewat. */
  more: number;
};

export function dueItems(rules: RecurringRule[], today: string): DueItem[] {
  return rules
    .flatMap((rule) => {
      const dates = dueDates(rule, today);
      return dates.length ? [{ rule, date: dates[0], more: dates.length - 1 }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.rule.id.localeCompare(b.rule.id));
}

/** Jadwal yang masih berjalan, urut jatuh tempo terdekat. */
export function sortByNext(rules: RecurringRule[]): RecurringRule[] {
  const rank = (rule: RecurringRule) => (isFinished(rule) ? 2 : rule.active ? 0 : 1);
  return [...rules].sort((a, b) => rank(a) - rank(b) || a.nextDate.localeCompare(b.nextDate) || a.id.localeCompare(b.id));
}

/** nextDate setelah jadwal disimpan. Mengubah nominal dan sejenisnya tidak membuang jatuh tempo yang menunggu. */
export function nextDateAfterSave(previous: RecurringRule | undefined, input: RecurringInput, today: string): string {
  if (!previous) return input.startDate;
  if (previous.startDate === input.startDate && previous.frequency === input.frequency) return previous.nextDate;
  return firstOnOrAfter(input.startDate, input.frequency, today);
}

/** nextDate saat jadwal dijalankan lagi: masa jeda tidak ditagih. */
export function nextDateAfterResume(rule: RecurringRule, today: string): string {
  const next = firstOnOrAfter(rule.startDate, rule.frequency, today);
  return next > rule.nextDate ? next : rule.nextDate;
}

export function checkRecurringRules(input: RecurringInput, previous: RecurringRule | undefined, today: string): string | null {
  if (!(input.amount > 0)) return "Nominal harus lebih dari 0";
  if (!input.note.trim()) return "Catatan wajib diisi";
  if (!input.accountId) return "Akun wajib dipilih";
  if (input.type === "transfer") {
    if (!input.transferAccountId) return "Akun tujuan wajib dipilih";
    if (input.transferAccountId === input.accountId) return "Akun tujuan harus berbeda dari akun sumber";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) return "Tanggal pertama wajib diisi";
  // Tanggal lama boleh tetap, tapi jadwal tidak boleh dibuat mundur (akan menagih semua yang sudah lewat).
  if (input.startDate < today && input.startDate !== previous?.startDate) {
    return "Tanggal pertama tidak boleh sebelum hari ini";
  }
  if (input.endDate !== null && input.endDate < input.startDate) return "Tanggal selesai harus setelah tanggal pertama";
  return null;
}

/** Waktu yang dipakai transaksi hasil jadwal. Tetap, supaya PC dan HP membuat baris yang sama. */
export function occurrenceDateTime(date: string): string {
  return `${date}T08:00`;
}

/**
 * Id transaksi untuk satu jadwal pada satu jatuh tempo. Sama di semua perangkat, jadi dicatat di PC dan di HP
 * pun hasil sync-nya tetap satu transaksi. Bentuk UUID v8, isinya hash FNV-1a dari "jadwal:tanggal".
 */
export function occurrenceId(ruleId: string, date: string): string {
  const text = `${ruleId}:${date}`;
  let hex = "";
  for (let lane = 0; lane < 4; lane += 1) {
    let hash = (0x811c9dc5 ^ Math.imul(lane + 1, 0x9e3779b1)) >>> 0;
    for (let index = 0; index < text.length; index += 1) {
      hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
    }
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
    hex += ((hash ^ (hash >>> 16)) >>> 0).toString(16).padStart(8, "0");
  }
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`;
}

export type MonthSummary = {
  income: number;
  expense: number;
  /** Pengeluaran terjadwal bulan ini yang belum dicatat atau dilewati. */
  unpaid: number;
};

/** Uang masuk dan keluar tetap pada bulan "YYYY-MM". Transfer tidak dihitung. */
export function summarizeMonth(rules: RecurringRule[], month: string): MonthSummary {
  const summary: MonthSummary = { income: 0, expense: 0, unpaid: 0 };
  for (const rule of rules) {
    if (!rule.active || rule.type === "transfer") continue;
    let date = firstOnOrAfter(rule.startDate, rule.frequency, `${month}-01`);
    while (date.slice(0, 7) === month && (rule.endDate === null || date <= rule.endDate)) {
      summary[rule.type] += rule.amount;
      if (rule.type === "expense" && date >= rule.nextDate) summary.unpaid += rule.amount;
      date = occurrenceAfter(rule.startDate, rule.frequency, date);
    }
  }
  return summary;
}

export function describeFrequency(rule: Pick<RecurringRule, "frequency" | "startDate">): string {
  const [, month, day] = parts(rule.startDate);
  if (rule.frequency === "weekly") return `Tiap ${DAY_NAMES[new Date(toUtc(rule.startDate)).getUTCDay()]}`;
  if (rule.frequency === "monthly") return `Tiap tanggal ${day}`;
  return `Tiap ${day} ${MONTH_NAMES[month - 1]}`;
}

export function shortDate(date: string, today: string): string {
  const [year, month, day] = parts(date);
  const label = `${day} ${MONTH_NAMES[month - 1].slice(0, 3)}`;
  return year === parts(today)[0] ? label : `${label} ${year}`;
}

export function dueLabel(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return "hari ini";
  if (days === 1) return "besok";
  if (days < 0) return `lewat ${-days} hari`;
  return shortDate(date, today);
}

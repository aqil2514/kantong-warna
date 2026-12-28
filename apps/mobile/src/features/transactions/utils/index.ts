import { TransactionListItem } from "../types";

// `transaction.date` sekarang datetime ISO penuh (tanggal+jam) — grouping
// tetap per hari kalender, jadi key-nya cuma bagian tanggal (YYYY-MM-DD),
// bukan string datetime penuh (kalau tidak, transaksi di hari sama tapi
// jam beda jadi dianggap grup terpisah).
function toDateKey(isoDatetime: string): string {
  return isoDatetime.slice(0, 10);
}

export function groupByDate(transactions: TransactionListItem[]) {
  const groups = new Map<string, TransactionListItem[]>();
  for (const transaction of transactions) {
    const key = toDateKey(transaction.date);
    const existing = groups.get(key) ?? [];
    existing.push(transaction);
    groups.set(key, existing);
  }
  return Array.from(groups.entries()).map(([date, data]) => ({
    title: date,
    data,
  }));
}

export function formatDateLabel(dateKey: string) {
  return new Date(dateKey).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTimeLabel(isoDatetime: string) {
  return new Date(isoDatetime).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
// "Kam, 24 Des" untuk judul grup harian.
export function formatDayHeader(dateKey: string) {
  return new Date(`${dateKey}T00:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
}

// "hari ini" atau "23 Des", untuk baris transaksi yang tidak berada di bawah judul tanggal.
export function formatRelativeDay(isoDatetime: string, today: string) {
  const dateKey = toDateKey(isoDatetime);
  if (dateKey === today) return "hari ini";
  return new Date(`${dateKey}T00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

// Selisih masuk dan keluar satu hari, dengan aturan yang sama dengan kartu ringkasan.
export function dayNet(transactions: TransactionListItem[]) {
  return transactions.reduce((sum, item) => {
    if (item.countsInCashflow === false || item.type === "transfer") return sum;
    return sum + (item.type === "income" ? item.amount : -item.amount);
  }, 0);
}

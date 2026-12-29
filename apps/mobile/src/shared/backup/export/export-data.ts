import type { Cell, ExportOptions, ExportPeriod, Query, Sheet } from "./types";

// Sama persis dengan versi desktop (apps/desktop/src/shared/backup/export/).

const TYPE_LABELS: Record<string, string> = { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" };
const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  cash: "Kas",
  debt: "Utang piutang",
  investment: "Investasi",
  third_party: "Dana pihak ketiga",
  forex: "Valas",
};
const DEBT_TYPE_LABELS: Record<string, string> = { receivable: "Piutang", payable: "Utang" };
const DEBT_STATUS_LABELS: Record<string, string> = {
  ongoing: "Berjalan",
  paid: "Lunas",
  written_off: "Dihapuskan",
};

/** Awalan `date` transaksi ("YYYY-MM-DDTHH:mm") untuk periode yang dipilih; `null` berarti semua. */
export function periodPrefix(period: ExportPeriod, today: Date): string | null {
  const year = String(today.getFullYear());
  if (period === "year") return year;
  if (period === "month") return `${year}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  return null;
}

type TransactionRow = {
  date: string;
  type: string;
  amount: number;
  account: string | null;
  transfer_account: string | null;
  category: string | null;
  contact: string | null;
  budget: string | null;
  note: string | null;
};

async function transactionSheet(query: Query, period: ExportPeriod, today: Date): Promise<Sheet> {
  const prefix = periodPrefix(period, today);
  const rows = await query<TransactionRow>(
    `SELECT t.date, t.type, t.amount, a.name AS account, ta.name AS transfer_account,
            c.name AS category, ct.name AS contact, b.name AS budget, t.note
     FROM transactions t
     LEFT JOIN accounts a ON a.id = t.account_id
     LEFT JOIN accounts ta ON ta.id = t.transfer_account_id
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN contacts ct ON ct.id = t.contact_id
     LEFT JOIN budgets b ON b.id = t.budget_id
     ${prefix ? "WHERE substr(t.date, 1, ?) = ?" : ""}
     ORDER BY t.date, t.created_at`,
    prefix ? [String(prefix.length), prefix] : []
  );
  return {
    name: "Transaksi",
    rows: [
      ["Tanggal", "Jam", "Jenis", "Jumlah", "Akun", "Ke akun", "Kategori", "Pihak", "Anggaran", "Catatan"],
      ...rows.map((row): Cell[] => [
        row.date.slice(0, 10),
        row.date.slice(11, 16),
        TYPE_LABELS[row.type] ?? row.type,
        row.amount,
        row.account,
        row.transfer_account,
        row.category,
        row.contact,
        row.budget,
        row.note,
      ]),
    ],
  };
}

type BalanceRow = { name: string; account_type: string; initial_balance: number; balance: number };

async function balanceSheet(query: Query): Promise<Sheet> {
  // Rumus sama dengan daftar akun: saldo awal + masuk - keluar - transfer keluar + transfer masuk.
  const rows = await query<BalanceRow>(
    `SELECT a.name, a.account_type, a.initial_balance,
       a.initial_balance
       + COALESCE((SELECT SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE -t.amount END)
                   FROM transactions t WHERE t.account_id = a.id), 0)
       + COALESCE((SELECT SUM(t.amount) FROM transactions t
                   WHERE t.type = 'transfer' AND t.transfer_account_id = a.id), 0) AS balance
     FROM accounts a
     ORDER BY a.name COLLATE NOCASE`,
    []
  );
  return {
    name: "Saldo akun",
    rows: [
      ["Akun", "Jenis", "Saldo awal", "Saldo sekarang"],
      ...rows.map((row): Cell[] => [
        row.name,
        ACCOUNT_TYPE_LABELS[row.account_type] ?? row.account_type,
        row.initial_balance,
        row.balance,
      ]),
    ],
  };
}

type DebtRow = {
  date: string;
  type: string;
  contact: string | null;
  amount: number;
  paid: number;
  status: string;
  note: string | null;
};

async function debtSheet(query: Query): Promise<Sheet> {
  const rows = await query<DebtRow>(
    `SELECT d.date, d.type, c.name AS contact, d.amount, d.status, d.note,
       COALESCE((SELECT SUM(p.amount) FROM debt_payments p WHERE p.debt_id = d.id), 0) AS paid
     FROM debts d
     LEFT JOIN contacts c ON c.id = d.contact_id
     ORDER BY d.date`,
    []
  );
  return {
    name: "Utang piutang",
    rows: [
      ["Tanggal", "Jenis", "Pihak", "Jumlah", "Sudah dibayar", "Sisa", "Status", "Catatan"],
      ...rows.map((row): Cell[] => [
        row.date.slice(0, 10),
        DEBT_TYPE_LABELS[row.type] ?? row.type,
        row.contact,
        row.amount,
        row.paid,
        row.status === "ongoing" ? row.amount - row.paid : 0,
        DEBT_STATUS_LABELS[row.status] ?? row.status,
        row.note,
      ]),
    ],
  };
}

/** CSV hanya memuat transaksi; Excel bisa memuat lembar tambahan. */
export async function buildSheets(query: Query, options: ExportOptions, today = new Date()): Promise<Sheet[]> {
  const sheets = [await transactionSheet(query, options.period, today)];
  if (options.format === "csv") return sheets;
  if (options.includeBalances) sheets.push(await balanceSheet(query));
  if (options.includeDebts) sheets.push(await debtSheet(query));
  return sheets;
}

export function exportFileName(options: ExportOptions, today = new Date()): string {
  const suffix = periodPrefix(options.period, today) ?? "semua";
  return `KantongWarna-transaksi-${suffix}.${options.format}`;
}

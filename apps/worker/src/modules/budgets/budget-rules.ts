// Aturan anggaran, lihat docs/concept/aturan-anggaran.md. File ini disalin di desktop, mobile, dan worker
// -- ubah ketiganya bersamaan, termasuk test-nya.

export type BudgetKind = "monthly" | "once";

/** Satu catatan batas: berlaku mulai `month`, atau hanya di `month` kalau `oneMonth`. */
export type BudgetLimit = { month: string; amount: number; oneMonth: boolean };

export type BudgetCategories = { id: string; name: string; categoryIds: string[] };

export type CategoryNode = { id: string; parentId: string | null };

type TransactionType = "income" | "expense" | "transfer";

export type BudgetInput = {
  id?: string;
  name: string;
  kind: BudgetKind;
  amount: number;
  categoryIds: string[];
};

export function checkBudgetRules(input: BudgetInput, budgets: BudgetCategories[]): string | null {
  if (!input.name.trim()) return "Nama anggaran wajib diisi";
  if (!(input.amount > 0)) return "Batas harus lebih dari 0";
  if (input.kind !== "monthly" && input.kind !== "once") return "Jenis anggaran harus tiap bulan atau sekali pakai";

  for (const other of budgets) {
    if (other.id === input.id) continue;
    if (other.categoryIds.some((categoryId) => input.categoryIds.includes(categoryId))) {
      return `Ada kategori yang sudah dipakai anggaran "${other.name}"`;
    }
  }
  return null;
}

/** Hanya pengeluaran berkas di luar dana titipan yang boleh punya anggaran. */
export function canHaveBudget(t: {
  type: TransactionType;
  isCashNeutral: boolean;
  accountType: string | null;
}): boolean {
  return t.type === "expense" && !t.isCashNeutral && t.accountType !== "third_party";
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function spentForMonth(kind: BudgetKind, totals: { month: string; total: number }[], month: string): number {
  return totals.reduce((sum, row) => (kind === "once" || row.month === month ? sum + row.total : sum), 0);
}

export function limitForMonth(limits: BudgetLimit[], month: string): number {
  const oneMonth = limits.find((limit) => limit.oneMonth && limit.month === month);
  if (oneMonth) return oneMonth.amount;

  const ongoing = limits.filter((limit) => !limit.oneMonth).sort((a, b) => a.month.localeCompare(b.month));
  // Bulan sebelum anggaran dibuat memakai batas pertamanya.
  const current = ongoing.filter((limit) => limit.month <= month).at(-1) ?? ongoing[0];
  return current?.amount ?? 0;
}

export function changeLimit(limits: BudgetLimit[], month: string, amount: number, oneMonth: boolean): BudgetLimit[] {
  const kept = limits.filter((limit) => {
    if (oneMonth) return !(limit.oneMonth && limit.month === month);
    // "Mulai bulan ini" mengganti semua perubahan sejak bulan itu; pengecualian bulan sesudahnya tetap.
    if (limit.oneMonth) return limit.month !== month;
    return limit.month < month;
  });
  return [...kept, { month, amount, oneMonth }].sort(
    (a, b) => a.month.localeCompare(b.month) || Number(a.oneMonth) - Number(b.oneMonth)
  );
}

/** Anggaran bawaan sebuah kategori; subkategori ikut induknya kecuali punya anggaran sendiri. */
export function defaultBudgetId(
  categoryId: string | null,
  categories: CategoryNode[],
  budgets: BudgetCategories[]
): string | null {
  const visited = new Set<string>();
  let current = categoryId;
  while (current && !visited.has(current)) {
    visited.add(current);
    const budget = budgets.find((item) => item.categoryIds.includes(current as string));
    if (budget) return budget.id;
    current = categories.find((category) => category.id === current)?.parentId ?? null;
  }
  return null;
}

export type BudgetChoice = { budgetId: string | null; manual: boolean };

/** Isian form setelah tipe atau kategori berubah. */
export function followCategory(
  state: BudgetChoice & { type: TransactionType; categoryId: string | null },
  categories: CategoryNode[],
  budgets: BudgetCategories[]
): BudgetChoice {
  if (state.type !== "expense") return { budgetId: null, manual: false };
  if (state.manual) return { budgetId: state.budgetId, manual: true };
  return { budgetId: defaultBudgetId(state.categoryId, categories, budgets), manual: false };
}

/** Transaksi tersimpan: isian yang tidak sama dengan bawaan kategorinya berarti dipilih manual. */
export function isManualChoice(
  budgetId: string | null,
  categoryId: string | null,
  categories: CategoryNode[],
  budgets: BudgetCategories[]
): boolean {
  return budgetId !== defaultBudgetId(categoryId, categories, budgets);
}

/**
 * Untuk kiriman yang tidak lewat form (MCP). `budgetId` undefined = tidak dikirim, null = tanpa anggaran.
 * `previous` diisi saat mengubah transaksi yang sudah ada.
 */
export function resolveBudgetId(
  next: { type: TransactionType; categoryId: string | null; budgetId: string | null | undefined },
  previous: { type: TransactionType; categoryId: string | null; budgetId: string | null } | null,
  categories: CategoryNode[],
  budgets: BudgetCategories[]
): string | null {
  if (next.type !== "expense") return null;
  if (next.budgetId !== undefined) return next.budgetId;

  const automatic = defaultBudgetId(next.categoryId, categories, budgets);
  if (!previous || previous.type !== "expense") return automatic;
  if (previous.categoryId === next.categoryId) return previous.budgetId;
  return isManualChoice(previous.budgetId, previous.categoryId, categories, budgets) ? previous.budgetId : automatic;
}

/** "Masukkan transaksi bulan ini": hanya yang belum punya anggaran dan kategorinya bawaan anggaran ini. */
export function idsToBackfill(
  rows: {
    id: string;
    type: TransactionType;
    isCashNeutral: boolean;
    accountType: string | null;
    categoryId: string | null;
    budgetId: string | null;
    date: string;
  }[],
  budgetId: string,
  month: string,
  categories: CategoryNode[],
  budgets: BudgetCategories[]
): string[] {
  return rows
    .filter(
      (row) =>
        !row.budgetId &&
        monthOf(row.date) === month &&
        canHaveBudget(row) &&
        defaultBudgetId(row.categoryId, categories, budgets) === budgetId
    )
    .map((row) => row.id);
}

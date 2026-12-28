import { canHaveBudget, limitForMonth, monthOf, spentForMonth } from "@/lib/budget-rules";
import { isAlive } from "../../shared";
import type { SyncSnapshot } from "../../types";

/** Terpakai dan sisa per anggaran pada satu bulan "YYYY-MM", hitungan yang sama dengan halaman Anggaran. */
export function summarizeBudgets(snapshot: SyncSnapshot, month: string) {
  const accountType = new Map(snapshot.accounts.map((a) => [a.id, a.accountType]));
  const categoryName = new Map(snapshot.categories.map((c) => [c.id, c.name]));
  const budgets = snapshot.budgets.filter(isAlive);
  const budgetIds = new Set(budgets.map((b) => b.id));

  const counted = snapshot.transactions.filter(
    (t) =>
      isAlive(t) &&
      canHaveBudget({
        type: t.type,
        isCashNeutral: t.isCashNeutral,
        accountType: t.accountId ? (accountType.get(t.accountId) ?? null) : null,
      })
  );
  const unassigned = counted.filter((t) => monthOf(t.date) === month && !(t.budgetId && budgetIds.has(t.budgetId)));

  return {
    month,
    items: budgets.map((budget) => {
      const totals = counted
        .filter((t) => t.budgetId === budget.id)
        .map((t) => ({ month: monthOf(t.date), total: t.amount }));
      const limit = limitForMonth(budget.limits, month);
      const spent = spentForMonth(budget.kind, totals, month);
      return {
        id: budget.id,
        name: budget.name,
        kind: budget.kind,
        categoryIds: budget.categoryIds,
        categoryNames: budget.categoryIds.map((id) => categoryName.get(id) ?? id),
        limit,
        spent,
        remaining: limit - spent,
      };
    }),
    unassigned: { count: unassigned.length, total: unassigned.reduce((sum, t) => sum + t.amount, 0) },
  };
}

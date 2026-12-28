"use client";

import { useCategories } from "@/hooks/resources";
import { cn } from "@/lib/utils";
import { useBudgetTransactions } from "@/shared/budgets/budget-queries";
import type { BudgetUsage } from "@/shared/budgets/budget-store";
import { BudgetTile } from "@/shared/budgets/budget-tile";
import { budgetColor, formatShort, remainingLabel, todayPercent, usedPercent } from "@/shared/budgets/budget-view";

import { useBudgetsDialog } from "../dialog";

const CHIP = "bg-secondary truncate rounded-full px-2.5 py-0.5 text-xs font-bold";

export function BudgetCard({ item, month }: { item: BudgetUsage; month: string }) {
  const { openDialog } = useBudgetsDialog();
  const { data: categories } = useCategories();
  const { budget, limit, spent, remaining } = item;
  const over = remaining < 0;
  const once = budget.kind === "once";
  const marker = once ? null : todayPercent(month);
  const defaults = budget.categoryIds.flatMap((id) => categories?.find((category) => category.id === id)?.name ?? []);

  return (
    <button
      type="button"
      onClick={() => openDialog("edit", budget.id)}
      aria-label={`Ubah anggaran ${budget.name}`}
      className={cn(
        "bg-card flex flex-col gap-3 rounded-3xl border p-5 text-left transition-shadow hover:shadow-md",
        over && "border-destructive border-2"
      )}
    >
      <span className="flex w-full items-center gap-3">
        <BudgetTile id={budget.id} name={budget.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-extrabold">{budget.name}</span>
            {budget.categoryIds.length === 0 && (
              <span className="text-pink bg-pink/10 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold">diisi manual</span>
            )}
          </span>
          <span className="text-muted-foreground block truncate text-xs">
            {once ? "Sekali pakai" : "Tiap bulan"}
            {budget.categoryIds.length > 0 && " · otomatis"}
          </span>
        </span>
        <span className={cn("text-lg font-extrabold whitespace-nowrap", over && "text-destructive")}>{remainingLabel(remaining)}</span>
      </span>

      <span className="bg-secondary relative block h-2.5 w-full rounded-full">
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.min(usedPercent(spent, limit), 100)}%`, backgroundColor: over ? "var(--destructive)" : budgetColor(budget.id) }}
        />
        {marker !== null && <span className="bg-foreground absolute -top-1 h-4.5 w-0.5" style={{ left: `${marker}%` }} title="Hari ini" />}
      </span>

      <span className="flex w-full items-start justify-between gap-2">
        <span className="flex min-w-0 flex-wrap gap-1.5">
          {defaults.map((name) => (
            <span key={name} className={CHIP}>
              {name}
            </span>
          ))}
          {once && <RecentChips budgetId={budget.id} />}
        </span>
        <span className="text-muted-foreground shrink-0 text-xs">
          {formatShort(spent)} dari {formatShort(limit)}
        </span>
      </span>
    </button>
  );
}

function RecentChips({ budgetId }: { budgetId: string }) {
  const { data } = useBudgetTransactions(budgetId, 2);
  return data?.map((row) => (
    <span key={row.id} className={CHIP}>
      {row.note}
      {row.category && ` · ${row.category}`} {formatShort(row.amount)}
    </span>
  ));
}

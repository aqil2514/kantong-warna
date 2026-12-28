"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/format-currency";
import { formatDate } from "@/lib/format-date";
import { useBudgets, useUnassigned } from "@/shared/budgets/budget-queries";
import { monthLabel } from "@/shared/budgets/budget-view";
import { useAssignBudget } from "@/shared/budgets/use-budget-mutations";

import { useMonth } from "../shared/use-month";
import { useBudgetsDialog } from "./context";

export function UnassignedDialog() {
  const { dialog, closeDialog } = useBudgetsDialog();
  const [viewed] = useMonth();
  const month = dialog?.dataId ?? viewed;
  const { data: rows } = useUnassigned(month);
  const { data: budgets } = useBudgets();
  const assign = useAssignBudget();

  return (
    <Dialog open onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg!">
        <DialogHeader>
          <DialogTitle>Belum masuk anggaran, {monthLabel(month)}</DialogTitle>
        </DialogHeader>
        {rows?.length === 0 && <p className="text-muted-foreground text-sm">Semua pengeluaran bulan ini sudah masuk anggaran.</p>}
        <ul className="divide-y">
          {rows?.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{row.note}</p>
                <p className="text-muted-foreground text-xs">
                  {formatDate(row.date, "date-only")}
                  {row.category && ` · ${row.category}`}
                </p>
              </div>
              <p className="text-sm font-bold">{formatCurrency(row.amount, "IDR")}</p>
              <select
                aria-label={`Anggaran untuk ${row.note}`}
                className="bg-secondary h-9 max-w-40 rounded-full px-3 text-sm font-semibold"
                value=""
                disabled={assign.isPending}
                onChange={(event) => assign.mutate({ transactionId: row.id, budgetId: event.target.value })}
              >
                <option value="" disabled>
                  Pilih anggaran
                </option>
                {budgets?.map((budget) => (
                  <option key={budget.id} value={budget.id}>
                    {budget.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

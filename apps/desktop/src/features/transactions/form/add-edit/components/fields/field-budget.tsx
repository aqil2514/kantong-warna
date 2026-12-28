"use client";

import { useEffect, useRef, useState } from "react";
import { useWatch } from "react-hook-form";
import { Ban, Check, ChevronsUpDown } from "lucide-react";

import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAccounts, useCategories } from "@/hooks/resources";
import { formatCurrency } from "@/lib/format-currency";
import { cn } from "@/lib/utils";
import { useBudgetOverview, useBudgets } from "@/shared/budgets/budget-queries";
import { canHaveBudget, defaultBudgetId, followCategory, isManualChoice, monthOf } from "@/shared/budgets/budget-rules";
import { BudgetTile } from "@/shared/budgets/budget-tile";
import { currentMonth, formatShort, remainingLabel } from "@/shared/budgets/budget-view";

import { useTransactionFormFields } from "../../context/transaction-form-fields-context";

/** Isian "Anggaran" pada pengeluaran: terisi dari kategori, tetap bisa dipilih sendiri. */
export function FieldBudget() {
  const { form, type, forexKind, transactionId } = useTransactionFormFields();
  const { data: budgets } = useBudgets();
  const { data: categories } = useCategories();
  const { data: accounts } = useAccounts();
  const [open, setOpen] = useState(false);

  const [accountId, categoryId, budgetId, manual, amount, date] = useWatch({
    control: form.control,
    name: ["account_id", "category_id", "budget_id", "budget_manual", "amount", "date"],
  });
  const month = date ? monthOf(date) : currentMonth();
  const { data: overview } = useBudgetOverview(month);

  const accountType = accounts?.find((account) => String(account.id) === accountId)?.account_type ?? null;
  const eligible = !forexKind && canHaveBudget({ type, isCashNeutral: false, accountType });
  const nodes = categories?.map((category) => ({ id: category.id, parentId: category.parent_id }));

  // Isian mengikuti kategori hanya saat tipe/kategori berubah; saat form ubah baru dibuka, nilai tersimpan dibiarkan.
  const followed = useRef<string | null>(null);
  useEffect(() => {
    if (!budgets || !nodes || !accounts) return;
    const key = `${eligible}|${categoryId}`;
    if (followed.current === key) return;
    const first = followed.current === null;
    followed.current = key;

    if (first && transactionId) {
      form.setValue("budget_manual", eligible && isManualChoice(budgetId ?? null, categoryId, nodes, budgets));
      return;
    }
    const next = followCategory(
      { type: eligible ? "expense" : "transfer", categoryId, budgetId: budgetId ?? null, manual: manual ?? false },
      nodes,
      budgets
    );
    form.setValue("budget_id", next.budgetId);
    form.setValue("budget_manual", next.manual);
  });

  if (!eligible || !budgets || budgets.length === 0 || !nodes) return null;

  const defaultId = defaultBudgetId(categoryId, nodes, budgets);
  const usage = (id: string) => overview?.items.find((item) => item.budget.id === id);
  const selected = budgets.find((budget) => budget.id === budgetId);
  const selectedUsage = selected ? usage(selected.id) : undefined;
  const categoryName = categories?.find((category) => category.id === categoryId)?.name;

  function choose(id: string | null) {
    form.setValue("budget_id", id, { shouldDirty: true });
    form.setValue("budget_manual", id !== defaultId);
    setOpen(false);
  }

  // Sisa setelah disimpan. Saat mengubah, nominal lama transaksi ini sudah terhitung, jadi dikembalikan dulu.
  let after: number | null = null;
  if (selected && selectedUsage) {
    const original = form.formState.defaultValues;
    const counted =
      transactionId &&
      original?.budget_id === selected.id &&
      (selected.kind === "once" || monthOf(original.date ?? "") === month);
    after = selectedUsage.remaining + (counted ? Number(original?.amount ?? 0) : 0) - Number(amount || 0);
  }

  return (
    <div className="space-y-2">
      <Label>Anggaran</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button type="button" className="border-input bg-card flex min-h-12 w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left" />
          }
        >
          {selected ? <BudgetTile id={selected.id} name={selected.name} className="size-8 rounded-xl text-sm" /> : <Ban className="text-muted-foreground size-5" />}
          <span className="min-w-0 flex-1 truncate text-sm">
            <span className="font-bold">{selected?.name ?? "Tanpa anggaran"}</span>
            {selectedUsage && <span className="text-muted-foreground ml-2">{remainingLabel(selectedUsage.remaining).toLowerCase()}</span>}
          </span>
          {selected && (
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold",
                manual ? "text-pink bg-pink/10" : "text-income bg-income/10"
              )}
            >
              {manual ? "dipilih manual" : "otomatis"}
            </span>
          )}
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" />
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-64 w-(--anchor-width) gap-1 overflow-y-auto rounded-2xl">
          {budgets.map((budget) => {
            const remaining = usage(budget.id)?.remaining;
            return (
              <Option key={budget.id} active={budget.id === selected?.id} onClick={() => choose(budget.id)}>
                <BudgetTile id={budget.id} name={budget.name} className="size-8 rounded-xl text-sm" />
                <span className="min-w-0 flex-1 truncate font-bold">{budget.name}</span>
                <span className="text-muted-foreground text-xs">
                  {budget.id === defaultId && "bawaan kategori ini · "}
                  {remaining !== undefined && remainingLabel(remaining).toLowerCase()}
                </span>
              </Option>
            );
          })}
          <Option active={!selected} onClick={() => choose(null)}>
            <Ban className="text-muted-foreground mx-1.5 size-5" />
            <span className="text-muted-foreground flex-1 font-bold">Tanpa anggaran</span>
          </Option>
        </PopoverContent>
      </Popover>
      {selected && after !== null && (
        <p className="text-muted-foreground text-xs">
          {!manual && categoryName && `Terisi dari kategori ${categoryName}. `}
          Setelah disimpan {after < 0 ? `lewat ${formatShort(after)}` : `sisanya ${formatCurrency(after, "IDR")}`}.
        </p>
      )}
    </div>
  );
}

function Option({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("hover:bg-secondary flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm", active && "bg-secondary")}
    >
      {children}
      <Check className={cn("size-4 shrink-0", !active && "invisible")} />
    </button>
  );
}

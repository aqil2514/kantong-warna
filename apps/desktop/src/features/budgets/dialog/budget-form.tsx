"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { FormFieldCurrency, FormFieldText } from "@/components/forms/form-fields";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useCategories } from "@/hooks/resources";
import { formatCurrency } from "@/lib/format-currency";
import { cn } from "@/lib/utils";
import { useBackfillPreview } from "@/shared/budgets/budget-queries";
import { limitForMonth, type BudgetKind } from "@/shared/budgets/budget-rules";
import type { Budget, SaveBudgetInput } from "@/shared/budgets/budget-store";
import { monthLabel } from "@/shared/budgets/budget-view";

const schema = z.object({
  name: z.string().trim().min(1, "Nama anggaran wajib diisi"),
  amount: z.number().positive("Batas harus lebih dari 0"),
  kind: z.enum(["monthly", "once"]),
  categoryIds: z.array(z.string()),
  oneMonth: z.boolean(),
  includeMonthTransactions: z.boolean(),
});

type Values = z.infer<typeof schema>;

type BudgetFormProps = {
  budgets: Budget[];
  budget?: Budget;
  month: string;
  isPending: boolean;
  onSubmit: (input: SaveBudgetInput) => void;
  onCancel: () => void;
  onDelete?: () => void;
};

export function BudgetForm({ budgets, budget, month, isPending, onSubmit, onCancel, onDelete }: BudgetFormProps) {
  const { data: categories } = useCategories();
  const currentLimit = budget ? limitForMonth(budget.limits, month) : 0;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: budget?.name ?? "",
      amount: currentLimit,
      kind: budget?.kind ?? "monthly",
      categoryIds: budget?.categoryIds ?? [],
      oneMonth: false,
      includeMonthTransactions: !budget,
    },
  });
  const { name, amount, kind, categoryIds, oneMonth, includeMonthTransactions } = useWatch({ control: form.control }) as Values;
  const { data: backfill } = useBackfillPreview({ id: budget?.id, categoryIds, month });
  const askLimitScope = budget?.kind === "monthly" && kind === "monthly" && amount !== currentLimit;

  // Kategori pengeluaran, subkategori di bawah induknya.
  const expense = categories?.filter((category) => category.type === "expense") ?? [];
  const usable = expense.filter((category) => category.is_active || categoryIds.includes(category.id));
  const roots = usable.filter((category) => !usable.some((parent) => parent.id === category.parent_id));
  const rows = roots.flatMap((root) => [
    { ...root, child: false },
    ...usable.filter((category) => category.parent_id === root.id).map((category) => ({ ...category, child: true })),
  ]);

  function toggle(id: string, checked: boolean) {
    form.setValue("categoryIds", checked ? [...categoryIds, id] : categoryIds.filter((item) => item !== id), { shouldDirty: true });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          id: budget?.id,
          name: values.name,
          kind: values.kind,
          amount: values.amount,
          categoryIds: values.categoryIds,
          month,
          oneMonth: askLimitScope && values.oneMonth,
          includeMonthTransactions: values.includeMonthTransactions,
        })
      )}
    >
      <FormFieldText form={form} name="name" label="Nama" placeholder="Misalnya Makan bulanan" />
      <FormFieldCurrency form={form} name="amount" label="Batas" />
      {askLimitScope && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Batas baru berlaku</p>
          <SegmentedControl
            label="Batas baru berlaku"
            fullWidth
            options={[
              { value: "from", label: `Mulai ${monthLabel(month)}` },
              { value: "one", label: `${monthLabel(month)} saja` },
            ]}
            value={oneMonth ? "one" : "from"}
            onChange={(value) => form.setValue("oneMonth", value === "one")}
          />
        </div>
      )}
      <div className="space-y-2">
        <p className="text-sm font-medium">Berlaku</p>
        <SegmentedControl<BudgetKind>
          label="Berlaku"
          fullWidth
          options={[
            { value: "monthly", label: "Tiap bulan" },
            { value: "once", label: "Sekali pakai" },
          ]}
          value={kind}
          onChange={(value) => form.setValue("kind", value, { shouldDirty: true })}
        />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">
          Kategori bawaan <span className="text-muted-foreground font-normal">(boleh kosong)</span>
        </p>
        <div className="max-h-52 space-y-1 overflow-y-auto rounded-2xl border p-2">
          {rows.length === 0 && <p className="text-muted-foreground p-2 text-sm">Belum ada kategori pengeluaran.</p>}
          {rows.map((category) => {
            const usedBy = budgets.find((item) => item.id !== budget?.id && item.categoryIds.includes(category.id));
            return (
              <label
                key={category.id}
                className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm", category.child && "pl-9", usedBy && "opacity-50")}
              >
                <Checkbox
                  checked={categoryIds.includes(category.id)}
                  disabled={Boolean(usedBy)}
                  onCheckedChange={(checked) => toggle(category.id, checked)}
                />
                <span className="flex-1 truncate">{category.name}</span>
                {usedBy && <span className="text-muted-foreground text-xs">dipakai {usedBy.name}</span>}
              </label>
            );
          })}
        </div>
        <p className="text-muted-foreground text-xs">
          Transaksi di kategori ini otomatis masuk "{name.trim() || "anggaran ini"}". Tetap bisa diganti per transaksi.
        </p>
      </div>

      {backfill && backfill.ids.length > 0 && (
        <label className="bg-secondary flex items-center gap-3 rounded-2xl px-4 py-3">
          <Checkbox
            checked={includeMonthTransactions}
            onCheckedChange={(checked) => form.setValue("includeMonthTransactions", checked)}
          />
          <span>
            <span className="block text-sm font-bold">Masukkan juga transaksi {monthLabel(month)}</span>
            <span className="text-muted-foreground block text-xs">
              {backfill.ids.length} transaksi, {formatCurrency(backfill.total, "IDR")}
            </span>
          </span>
        </label>
      )}

      <div className="flex items-center gap-2">
        {onDelete && (
          <Button type="button" variant="ghost" className="text-destructive" onClick={onDelete} disabled={isPending}>
            Hapus
          </Button>
        )}
        <Button type="button" variant="ghost" className="ml-auto" onClick={onCancel} disabled={isPending}>
          Batal
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </form>
  );
}

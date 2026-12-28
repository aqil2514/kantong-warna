import { useCallback, useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { Ban, ChevronDown } from "lucide-react-native";
import type { TransactionFormOutput, TransactionFormValues } from "@/features/transactions/form/schema";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { useDatabase } from "@/lib/database";
import { canHaveBudget, defaultBudgetId, followCategory, isManualChoice, monthOf } from "@/shared/budgets/budget-rules";
import { currentMonth, remainingLabel } from "@/shared/budgets/budget-view";
import { BudgetPickerSheet, type BudgetPickerSheetRef } from "./budget-picker-sheet";
import { BudgetTile } from "./budget-tile";
import { useBudgetData } from "./use-budget-data";

type BudgetFieldProps = {
  form: UseFormReturn<TransactionFormValues, unknown, TransactionFormOutput>;
  forex: boolean;
  /** Transaksi tersimpan: isiannya dibiarkan sampai tipe atau kategori diganti. */
  isExisting?: boolean;
};

// Baris "Anggaran" pada pengeluaran: terisi dari kategori, tetap bisa dipilih sendiri.
export function BudgetField({ form, forex, isExisting }: BudgetFieldProps) {
  const db = useDatabase();
  const sheet = useRef<BudgetPickerSheetRef>(null);
  const [type, accountId, categoryId, budgetId, manual, date] = useWatch({
    control: form.control,
    name: ["type", "account_id", "category_id", "budget_id", "budget_manual", "date"],
  });
  const { data, isLoading } = useBudgetData(date ? monthOf(date) : currentMonth());

  const accountFetcher = useCallback(async () => {
    const row = await db.getFirstAsync<{ account_type: string }>("SELECT account_type FROM accounts WHERE id = ?", [
      accountId,
    ]);
    return row?.account_type ?? null;
  }, [db, accountId]);
  const account = useReportQuery(`account-type|${accountId}`, accountFetcher, null);

  const eligible = !forex && canHaveBudget({ type, isCashNeutral: false, accountType: account.data });
  const budgets = data.overview.items.map((item) => item.budget);
  const ready = !isLoading && !account.isLoading;

  // Isian mengikuti kategori hanya saat tipe atau kategori berubah.
  const followed = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const key = `${eligible}|${categoryId}`;
    if (followed.current === key) return;
    const first = followed.current === null;
    followed.current = key;

    if (first && isExisting) {
      form.setValue("budget_manual", eligible && isManualChoice(budgetId ?? null, categoryId, data.nodes, budgets));
      return;
    }
    const next = followCategory(
      { type: eligible ? "expense" : "transfer", categoryId, budgetId: budgetId ?? null, manual: manual ?? false },
      data.nodes,
      budgets
    );
    form.setValue("budget_id", next.budgetId);
    form.setValue("budget_manual", next.manual);
  });

  if (!eligible || budgets.length === 0) return null;

  const selected = data.overview.items.find((item) => item.budget.id === budgetId);
  const defaultId = defaultBudgetId(categoryId, data.nodes, budgets);
  const categoryName = data.categories.find((category) => category.id === categoryId)?.name;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Anggaran"
        onPress={() => sheet.current?.present()}
        className="flex-row items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-3 py-2"
      >
        {selected ? (
          <BudgetTile id={selected.budget.id} name={selected.budget.name} small />
        ) : (
          <View className="size-9 items-center justify-center">
            <Ban size={22} color="#5F5D79" />
          </View>
        )}
        <View className="flex-1">
          <Text className="text-[10px] font-bold text-neutral-600">ANGGARAN</Text>
          <Text className="text-sm font-extrabold text-neutral-900" numberOfLines={1}>
            {selected?.budget.name ?? "Tanpa anggaran"}
            {selected && (
              <Text className="text-xs font-normal text-neutral-600"> {remainingLabel(selected.remaining).toLowerCase()}</Text>
            )}
          </Text>
        </View>
        {selected && (
          <Text
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
              manual ? "bg-pink-50 text-pink-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {manual ? "dipilih manual" : "otomatis"}
          </Text>
        )}
        <ChevronDown size={16} color="#5F5D79" />
      </Pressable>
      <BudgetPickerSheet
        ref={sheet}
        allowNone
        value={selected?.budget.id ?? null}
        options={data.overview.items.map((item) => ({
          id: item.budget.id,
          name: item.budget.name,
          caption: [
            item.budget.id === defaultId && categoryName ? `Bawaan ${categoryName}` : null,
            item.budget.kind === "once" ? "Sekali pakai" : null,
            remainingLabel(item.remaining),
          ]
            .filter(Boolean)
            .join(" · "),
        }))}
        onSelect={(id) => {
          form.setValue("budget_id", id, { shouldDirty: true });
          form.setValue("budget_manual", id !== defaultId);
        }}
      />
    </>
  );
}

import { useCallback, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check } from "lucide-react-native";
import { CardTextField } from "@/components/forms/card-text-field";
import { FormFieldAmount } from "@/components/forms/form-fields/form-field-amount";
import { FormScreen } from "@/components/forms/form-screen";
import { SegmentedControl } from "@/components/segmented-control";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { useDatabase } from "@/lib/database";
import { formatCurrency } from "@/lib/utils";
import { limitForMonth } from "@/shared/budgets/budget-rules";
import { deleteBudget, findBackfill, saveBudget, type Budget } from "@/shared/budgets/budget-store";
import { monthLabel } from "@/shared/budgets/budget-view";
import type { CategoryName } from "./use-budget-data";

const schema = z.object({
  name: z.string().trim().min(1, "Nama anggaran wajib diisi"),
  amount: z.coerce.number().positive("Batas harus lebih dari 0"),
  kind: z.enum(["monthly", "once"]),
  categoryIds: z.array(z.string()),
  oneMonth: z.boolean(),
  includeMonthTransactions: z.boolean(),
});

type Input = z.input<typeof schema>;
type Output = z.output<typeof schema>;

type BudgetFormProps = {
  budgets: Budget[];
  budget?: Budget;
  categories: CategoryName[];
  month: string;
};

export function BudgetForm({ budgets, budget, categories, month }: BudgetFormProps) {
  const db = useDatabase();
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [currentLimit] = useState(() => (budget ? limitForMonth(budget.limits, month) : 0));
  const form = useForm<Input, unknown, Output>({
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
  const [amount, kind, categoryIds, oneMonth, includeMonthTransactions] = useWatch({
    control: form.control,
    name: ["amount", "kind", "categoryIds", "oneMonth", "includeMonthTransactions"],
  });
  const askLimitScope = budget?.kind === "monthly" && kind === "monthly" && Number(amount) !== currentLimit;

  const selectedKey = categoryIds.join(",");
  const backfillFetcher = useCallback(
    () => findBackfill(db, { id: budget?.id, categoryIds: selectedKey ? selectedKey.split(",") : [], month }),
    [db, budget?.id, selectedKey, month]
  );
  const { data: backfill } = useReportQuery(`backfill|${selectedKey}|${month}`, backfillFetcher, { ids: [], total: 0 });

  // Kategori pengeluaran, subkategori di bawah induknya.
  const usable = categories.filter(
    (category) => category.type === "expense" && (category.is_active === 1 || categoryIds.includes(category.id))
  );
  const rows = usable
    .filter((category) => !usable.some((parent) => parent.id === category.parent_id))
    .flatMap((root) => [
      { ...root, child: false },
      ...usable.filter((category) => category.parent_id === root.id).map((category) => ({ ...category, child: true })),
    ]);

  const submit = form.handleSubmit(async (values) => {
    setIsPending(true);
    try {
      await saveBudget(db, {
        id: budget?.id,
        name: values.name,
        kind: values.kind,
        amount: values.amount,
        categoryIds: values.categoryIds,
        month,
        oneMonth: askLimitScope && values.oneMonth,
        includeMonthTransactions: values.includeMonthTransactions,
      });
      router.back();
    } catch (error) {
      Alert.alert("Tidak bisa disimpan", error instanceof Error ? error.message : String(error));
    } finally {
      setIsPending(false);
    }
  });

  function confirmDelete(target: Budget) {
    Alert.alert(`Hapus anggaran ${target.name}?`, "Transaksinya tetap ada, jadi tanpa anggaran.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          await deleteBudget(db, target.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <FormScreen
      title={budget ? "Ubah anggaran" : "Buat anggaran"}
      submitLabel="Simpan"
      isPending={isPending}
      onSubmit={() => submit()}
      onDelete={budget ? () => confirmDelete(budget) : undefined}
    >
      <CardTextField form={form} name="name" label="Nama" placeholder="Mis. Makan bulanan" />
      <FormFieldAmount form={form as unknown as UseFormReturn<Input>} name="amount" label="Batas" />
      {askLimitScope && (
        <View className="gap-1.5">
          <Text className="text-xs font-bold text-neutral-600">Batas baru berlaku</Text>
          <SegmentedControl
            options={[
              { value: "from", label: `Mulai ${monthLabel(month)}` },
              { value: "one", label: `${monthLabel(month)} saja` },
            ]}
            value={oneMonth ? "one" : "from"}
            onChange={(value) => form.setValue("oneMonth", value === "one")}
          />
        </View>
      )}
      <SegmentedControl
        options={[
          { value: "monthly", label: "Tiap bulan" },
          { value: "once", label: "Sekali pakai" },
        ]}
        value={kind}
        onChange={(value) => form.setValue("kind", value as Output["kind"])}
      />

      <View className="gap-1.5">
        <Text className="text-xs font-bold text-neutral-600">Kategori bawaan (boleh kosong)</Text>
        <View className="rounded-[22px] bg-white py-1">
          {rows.length === 0 && <Text className="px-3.5 py-2 text-sm text-neutral-600">Belum ada kategori pengeluaran.</Text>}
          {rows.map((category) => {
            const usedBy = budgets.find((item) => item.id !== budget?.id && item.categoryIds.includes(category.id));
            const checked = categoryIds.includes(category.id);
            return (
              <Pressable
                key={category.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled: Boolean(usedBy) }}
                disabled={Boolean(usedBy)}
                onPress={() =>
                  form.setValue(
                    "categoryIds",
                    checked ? categoryIds.filter((id) => id !== category.id) : [...categoryIds, category.id]
                  )
                }
                className={`h-11 flex-row items-center gap-3 ${category.child ? "pl-9" : "pl-3.5"} pr-3.5 ${usedBy ? "opacity-40" : ""}`}
              >
                <CheckBox checked={checked} />
                <Text className="flex-1 text-sm font-semibold text-neutral-900" numberOfLines={1}>
                  {category.name}
                </Text>
                {usedBy && <Text className="text-[11px] text-neutral-600">dipakai {usedBy.name}</Text>}
              </Pressable>
            );
          })}
        </View>
      </View>

      {backfill.ids.length > 0 && (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: includeMonthTransactions }}
          onPress={() => form.setValue("includeMonthTransactions", !includeMonthTransactions)}
          className="flex-row items-center gap-3 rounded-[22px] bg-white px-3.5 py-3"
        >
          <CheckBox checked={includeMonthTransactions} />
          <View className="flex-1">
            <Text className="text-sm font-bold text-neutral-900">Masukkan juga transaksi {monthLabel(month)}</Text>
            <Text className="text-[11px] text-neutral-600">
              {backfill.ids.length} transaksi, {formatCurrency(backfill.total)}
            </Text>
          </View>
        </Pressable>
      )}
    </FormScreen>
  );
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <View className={`size-5 items-center justify-center rounded-md ${checked ? "bg-navy" : "border-2 border-neutral-300"}`}>
      {checked && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
    </View>
  );
}

import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { ChipGroup } from "@/components/chip-group";
import { CardTextField } from "@/components/forms/card-text-field";
import { FormFieldAmount } from "@/components/forms/form-fields/form-field-amount";
import { FormFieldDate } from "@/components/forms/form-fields/form-field-date";
import { FormScreen } from "@/components/forms/form-screen";
import { PillButton } from "@/components/pill-button";
import { SegmentedControl } from "@/components/segmented-control";
import type { BudgetData } from "@/features/budgets/use-budget-data";
import { bumpDataVersion } from "@/lib/data-version";
import { useDatabase } from "@/lib/database";
import { toLocalDate } from "@/lib/utils";
import { defaultBudgetId } from "@/shared/budgets/budget-rules";
import { useCloudSync } from "@/shared/cloud-sync";
import type { Frequency, RecurringMode, RecurringRule, RecurringType } from "@/shared/recurring/recurring-rules";
import { deleteRule, saveRule, setRuleActive } from "@/shared/recurring/recurring-store";

import type { RecurringData } from "./use-recurring-data";

const schema = z.object({
  type: z.enum(["income", "expense", "transfer"]),
  note: z.string(),
  amount: z.coerce.number(),
  accountId: z.string(),
  transferAccountId: z.string().nullable(),
  categoryId: z.string().nullable(),
  /** "auto" = ikut kategori, "none" = tanpa anggaran, selain itu id anggaran. */
  budget: z.string(),
  frequency: z.enum(["weekly", "monthly", "yearly"]),
  startDate: z.string(),
  endDate: z.string(),
  mode: z.enum(["ask", "auto"]),
});

type Input = z.input<typeof schema>;
type Output = z.output<typeof schema>;

type RecurringFormProps = {
  rule?: RecurringRule;
  accounts: RecurringData["accounts"];
  budgetData: BudgetData;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function RecurringForm({ rule, accounts, budgetData }: RecurringFormProps) {
  const db = useDatabase();
  const router = useRouter();
  const { snapshot } = useCloudSync();
  const [isPending, setIsPending] = useState(false);
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: rule?.type ?? "expense",
      note: rule?.note ?? "",
      amount: rule?.amount ?? 0,
      accountId: rule?.accountId ?? "",
      transferAccountId: rule?.transferAccountId ?? null,
      categoryId: rule?.categoryId ?? null,
      budget: rule?.budgetMode === "manual" ? (rule.budgetId ?? "none") : "auto",
      frequency: rule?.frequency ?? "monthly",
      startDate: rule?.startDate ?? toLocalDate(),
      endDate: rule?.endDate ?? "",
      mode: rule?.mode ?? "ask",
    },
  });
  const [type, accountId, transferAccountId, categoryId, budget, frequency, endDate, mode] = useWatch({
    control: form.control,
    name: ["type", "accountId", "transferAccountId", "categoryId", "budget", "frequency", "endDate", "mode"],
  });

  // Hanya akun kas/bank: utang, valas, investasi, dan titipan punya pencatatan sendiri.
  const accountOptions = accounts
    .filter((account) => account.account_type === "cash" && (account.is_active === 1 || account.id === rule?.accountId))
    .map((account) => ({ value: account.id, label: account.name }));
  const categoryOptions = budgetData.categories
    .filter((category) => category.type === type && (category.is_active === 1 || category.id === rule?.categoryId))
    .map((category) => ({ value: category.id, label: category.name }));
  const budgets = budgetData.overview.items.map((item) => item.budget);
  const defaultBudget = budgets.find((item) => item.id === defaultBudgetId(categoryId, budgetData.nodes, budgets));

  async function run(action: () => Promise<unknown>, failure: string) {
    setIsPending(true);
    try {
      await action();
      bumpDataVersion();
      router.back();
    } catch (error) {
      Alert.alert(failure, errorText(error));
    } finally {
      setIsPending(false);
    }
  }

  const submit = form.handleSubmit((values) =>
    run(
      () =>
        saveRule(
          db,
          {
            id: rule?.id,
            type: values.type,
            note: values.note,
            amount: values.amount,
            accountId: values.accountId,
            transferAccountId: values.type === "transfer" ? values.transferAccountId : null,
            categoryId: values.type === "transfer" ? null : values.categoryId,
            budgetMode: values.budget === "auto" ? "auto" : "manual",
            budgetId: values.budget === "auto" || values.budget === "none" ? null : values.budget,
            frequency: values.frequency,
            startDate: values.startDate,
            endDate: values.endDate || null,
            mode: values.mode,
          },
          toLocalDate()
        ),
      "Tidak bisa disimpan"
    )
  );

  function confirmDelete(target: RecurringRule) {
    Alert.alert(`Hapus jadwal ${target.note}?`, "Transaksi yang sudah tercatat tetap ada.", [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: () => run(() => deleteRule(db, target.id), "Gagal menghapus") },
    ]);
  }

  const label = (text: string) => <Text className="text-xs font-bold text-neutral-600">{text}</Text>;

  return (
    <FormScreen
      title={rule ? "Ubah jadwal" : "Tambah jadwal"}
      submitLabel="Simpan jadwal"
      isPending={isPending}
      onSubmit={() => submit()}
      onDelete={rule ? () => confirmDelete(rule) : undefined}
    >
      <SegmentedControl
        options={[
          { value: "expense", label: "Pengeluaran" },
          { value: "income", label: "Pemasukan" },
          { value: "transfer", label: "Transfer" },
        ]}
        value={type}
        onChange={(value) => {
          form.setValue("type", value as RecurringType);
          form.setValue("categoryId", null);
        }}
      />
      <CardTextField form={form} name="note" label="Catatan" placeholder="Mis. WiFi rumah" />
      <FormFieldAmount form={form as unknown as UseFormReturn<Input>} name="amount" />

      <View className="gap-1.5">
        {label(type === "income" ? "Masuk ke" : "Akun")}
        <ChipGroup value={accountId} options={accountOptions} onChange={(value) => form.setValue("accountId", value)} />
      </View>
      {type === "transfer" && (
        <View className="gap-1.5">
          {label("Akun tujuan")}
          <ChipGroup
            value={transferAccountId ?? ""}
            options={accountOptions.filter((option) => option.value !== accountId)}
            onChange={(value) => form.setValue("transferAccountId", value)}
          />
        </View>
      )}
      {type !== "transfer" && categoryOptions.length > 0 && (
        <View className="gap-1.5">
          {label("Kategori")}
          <ChipGroup
            value={categoryId ?? ""}
            options={categoryOptions}
            onChange={(value) => form.setValue("categoryId", value === categoryId ? null : value)}
          />
        </View>
      )}
      {type === "expense" && budgets.length > 0 && (
        <View className="gap-1.5">
          {label("Anggaran")}
          <ChipGroup
            value={budget}
            options={[
              { value: "auto", label: `Otomatis (${defaultBudget?.name ?? "tanpa anggaran"})` },
              { value: "none", label: "Tanpa anggaran" },
              ...budgets.map((item) => ({ value: item.id, label: item.name })),
            ]}
            onChange={(value) => form.setValue("budget", value)}
          />
        </View>
      )}

      <View className="gap-1.5">
        {label("Ulangi")}
        <SegmentedControl
          options={[
            { value: "weekly", label: "Tiap minggu" },
            { value: "monthly", label: "Tiap bulan" },
            { value: "yearly", label: "Tiap tahun" },
          ]}
          value={frequency}
          onChange={(value) => form.setValue("frequency", value as Frequency)}
        />
      </View>
      <FormFieldDate form={form} name="startDate" label="Tanggal pertama" mode="date" />
      {endDate ? (
        <View className="gap-1">
          <FormFieldDate form={form} name="endDate" label="Selesai" mode="date" />
          <Pressable accessibilityRole="button" onPress={() => form.setValue("endDate", "")}>
            <Text className="text-xs font-bold text-neutral-600">Hapus tanggal selesai</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => form.setValue("endDate", form.getValues("startDate"))}>
          <Text className="text-xs font-bold text-navy">+ Tanggal selesai</Text>
        </Pressable>
      )}

      <View className="gap-1.5">
        {label("Saat jatuh tempo")}
        <SegmentedControl
          options={[
            { value: "ask", label: "Tanya dulu" },
            { value: "auto", label: "Catat otomatis" },
          ]}
          value={mode}
          onChange={(value) => form.setValue("mode", value as RecurringMode)}
        />
        <Text className="text-[11px] text-neutral-600">
          {mode === "ask"
            ? "Muncul di Beranda, nominal masih bisa diubah sebelum dicatat."
            : "Dicatat saat aplikasi dibuka, bisa dibatalkan."}
        </Text>
      </View>

      {snapshot.status !== "off" && (
        <Text className="rounded-2xl bg-white px-3.5 py-3 text-[11px] text-neutral-600">
          Jadwal ikut cloud sync. Dibuka di PC dan HP pun, satu jatuh tempo tetap satu transaksi.
        </Text>
      )}

      {rule && (
        <PillButton
          label={rule.active ? "Jeda jadwal" : "Lanjutkan jadwal"}
          disabled={isPending}
          onPress={() => run(() => setRuleActive(db, rule.id, !rule.active, toLocalDate()), "Gagal memperbarui")}
        />
      )}
    </FormScreen>
  );
}

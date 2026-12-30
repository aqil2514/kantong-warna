"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { FormFieldCurrency, FormFieldDate, FormFieldSelect, FormFieldText } from "@/components/forms/form-fields";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { useAccounts, useCategories } from "@/hooks/resources";
import { useBudgets } from "@/shared/budgets/budget-queries";
import { defaultBudgetId } from "@/shared/budgets/budget-rules";
import { useCloudSyncSettings } from "@/shared/cloud-sync/use-cloud-sync-settings";
import {
  localDate,
  type Frequency,
  type RecurringInput,
  type RecurringMode,
  type RecurringRule,
  type RecurringType,
} from "@/shared/recurring/recurring-rules";

const schema = z
  .object({
    type: z.enum(["income", "expense", "transfer"]),
    note: z.string().trim().min(1, "Catatan wajib diisi"),
    amount: z.number().positive("Nominal harus lebih dari 0"),
    accountId: z.string().min(1, "Akun wajib dipilih"),
    transferAccountId: z.string().nullable(),
    categoryId: z.string().nullable(),
    /** "auto" = ikut kategori, "none" = tanpa anggaran, selain itu id anggaran. */
    budget: z.string().nullable(),
    frequency: z.enum(["weekly", "monthly", "yearly"]),
    startDate: z.string().min(1, "Tanggal pertama wajib diisi"),
    endDate: z.string(),
    mode: z.enum(["ask", "auto"]),
  })
  .superRefine((values, ctx) => {
    if (values.type !== "transfer") return;
    if (!values.transferAccountId) {
      ctx.addIssue({ code: "custom", path: ["transferAccountId"], message: "Akun tujuan wajib dipilih" });
    } else if (values.transferAccountId === values.accountId) {
      ctx.addIssue({ code: "custom", path: ["transferAccountId"], message: "Akun tujuan harus berbeda dari akun sumber" });
    }
  });

type Values = z.infer<typeof schema>;

type RecurringFormProps = {
  rule?: RecurringRule;
  isPending: boolean;
  onSubmit: (input: RecurringInput) => void;
  onCancel: () => void;
  onDelete?: () => void;
  onToggle?: () => void;
};

export function RecurringForm({ rule, isPending, onSubmit, onCancel, onDelete, onToggle }: RecurringFormProps) {
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const { data: budgets } = useBudgets();
  const { data: settings } = useCloudSyncSettings();
  const form = useForm<Values>({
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
      startDate: rule?.startDate ?? localDate(),
      endDate: rule?.endDate ?? "",
      mode: rule?.mode ?? "ask",
    },
  });
  const [type, frequency, mode, categoryId] = useWatch({ control: form.control, name: ["type", "frequency", "mode", "categoryId"] });

  // Hanya akun kas/bank: utang, valas, investasi, dan titipan punya pencatatan sendiri.
  const accountOptions = (accounts ?? [])
    .filter((account) => account.account_type === "cash" && (account.is_active || String(account.id) === rule?.accountId))
    .map((account) => ({ value: String(account.id), label: account.name }));
  const categoryOptions = (categories ?? [])
    .filter((category) => category.type === type && (category.is_active || category.id === rule?.categoryId))
    .map((category) => ({ value: category.id, label: category.name }));
  const nodes = (categories ?? []).map((category) => ({ id: category.id, parentId: category.parent_id }));
  const defaultBudget = budgets?.find((budget) => budget.id === defaultBudgetId(categoryId, nodes, budgets));
  const budgetOptions = [
    { value: "auto", label: `Otomatis dari kategori (${defaultBudget?.name ?? "tanpa anggaran"})` },
    { value: "none", label: "Tanpa anggaran" },
    ...(budgets ?? []).map((budget) => ({ value: budget.id, label: budget.name })),
  ];

  function changeType(next: RecurringType) {
    form.setValue("type", next, { shouldDirty: true });
    form.setValue("categoryId", null);
  }

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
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
        })
      )}
    >
      <SegmentedControl<RecurringType>
        label="Jenis"
        fullWidth
        options={[
          { value: "expense", label: "Pengeluaran" },
          { value: "income", label: "Pemasukan" },
          { value: "transfer", label: "Transfer" },
        ]}
        value={type}
        onChange={changeType}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormFieldText form={form} name="note" label="Catatan" placeholder="Misalnya WiFi rumah" />
        <FormFieldCurrency form={form} name="amount" label="Nominal" />
        <FormFieldSelect form={form} name="accountId" label={type === "income" ? "Masuk ke" : "Akun"} options={accountOptions} />
        {type === "transfer" ? (
          <FormFieldSelect form={form} name="transferAccountId" label="Akun tujuan" options={accountOptions} />
        ) : (
          <FormFieldSelect
            form={form}
            name="categoryId"
            label="Kategori"
            options={categoryOptions}
            allowClear
            clearLabel="Tanpa kategori"
          />
        )}
      </div>
      {type === "expense" && (budgets?.length ?? 0) > 0 && (
        <FormFieldSelect form={form} name="budget" label="Anggaran" options={budgetOptions} />
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium">Ulangi</p>
        <SegmentedControl<Frequency>
          label="Ulangi"
          fullWidth
          options={[
            { value: "weekly", label: "Tiap minggu" },
            { value: "monthly", label: "Tiap bulan" },
            { value: "yearly", label: "Tiap tahun" },
          ]}
          value={frequency}
          onChange={(value) => form.setValue("frequency", value, { shouldDirty: true })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormFieldDate form={form} name="startDate" label="Tanggal pertama" withTime={false} />
        <FormFieldDate form={form} name="endDate" label="Selesai (boleh kosong)" withTime={false} />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Saat jatuh tempo</p>
        <SegmentedControl<RecurringMode>
          label="Saat jatuh tempo"
          fullWidth
          options={[
            { value: "ask", label: "Tanya dulu" },
            { value: "auto", label: "Catat otomatis" },
          ]}
          value={mode}
          onChange={(value) => form.setValue("mode", value, { shouldDirty: true })}
        />
        <p className="text-muted-foreground text-xs">
          {mode === "ask"
            ? "Muncul di Beranda, nominal masih bisa diubah sebelum dicatat."
            : "Dicatat saat aplikasi dibuka, bisa dibatalkan."}
        </p>
      </div>

      {settings?.enabled && (
        <p className="bg-secondary rounded-2xl px-4 py-3 text-xs">
          Jadwal ikut cloud sync. Dibuka di PC dan HP pun, satu jatuh tempo tetap satu transaksi.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {onDelete && (
          <Button type="button" variant="ghost" className="text-destructive" onClick={onDelete} disabled={isPending}>
            Hapus
          </Button>
        )}
        {onToggle && (
          <Button type="button" variant="ghost" onClick={onToggle} disabled={isPending}>
            {rule?.active ? "Jeda" : "Lanjutkan"}
          </Button>
        )}
        <Button type="button" variant="ghost" className="ml-auto" onClick={onCancel} disabled={isPending}>
          Batal
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan jadwal"}
        </Button>
      </div>
    </form>
  );
}

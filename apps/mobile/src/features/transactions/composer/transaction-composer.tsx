import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Calendar, ChevronDown, Paperclip, Tag, Text as TextIcon, X, type LucideIcon } from "lucide-react-native";
import { calculatorValue, formatExpression, pressCalculatorKey } from "@/components/forms/form-fields/calculator-input";
import { FormFieldDate, FormFieldDescription, FormFieldNumber } from "@/components/forms/form-fields";
import { AccountPickerSheet, type AccountPickerSheetRef } from "@/features/accounts/content/account-picker-sheet";
import {
  CategoryPickerSheet,
  type CategoryPickerSheetRef,
} from "@/features/categories/content/category-picker-sheet";
import { LabelPickerSheet, type LabelPickerSheetRef } from "@/features/labels/field/label-picker-sheet";
import { resolveAccountIcon } from "@/lib/account-icons";
import { ACCOUNT_COLORS } from "@/lib/account-colors";
import { useDatabase } from "@/lib/database";
import { formatCurrency, toLocalDate } from "@/lib/utils";
import { AttachmentSourceSheet, type AttachmentSourceSheetRef } from "@/shared/attachments/attachment-source-sheet";
import { toPendingAttachment, type PendingAttachment } from "@/shared/attachments/pending-attachment";
import { PendingAttachmentThumbnail } from "@/shared/attachments/pending-attachment-thumbnail";
import { FieldDebtAction } from "../form/fields/field-debt-action";
import { FormFieldContact } from "../form/fields/form-field-contact";
import { transactionSchema, type TransactionFormOutput, type TransactionFormValues } from "../form/schema";
import { useTransactionDebtFields } from "../form/use-transaction-debt-fields";
import { useTransactionForexFields } from "../form/use-transaction-forex-fields";
import { splitCategoryName, visibleShortcuts } from "./category-tile";
import { Keypad } from "./keypad";
import { ShortcutGrid, type Shortcut } from "./shortcut-grid";
import { useAccountShortcuts, useCategoryShortcuts, type CategoryShortcut } from "./use-composer-options";

type TransactionType = TransactionFormValues["type"];

const TYPES: { value: TransactionType; label: string; color: string; question: string; accountPrefix: string }[] = [
  { value: "expense", label: "Keluar", color: "#C8432F", question: "Masuk amplop mana?", accountPrefix: "dari" },
  { value: "income", label: "Masuk", color: "#0E8A68", question: "Sumber pemasukan?", accountPrefix: "ke" },
  { value: "transfer", label: "Pindah", color: "#1C6FB5", question: "Pindah ke kantong mana?", accountPrefix: "dari" },
];

const TILE_COLORS = ["#7C5CFF", "#FF7A59", "#3FA9F5", "#22B88F", "#F0A417", "#F25C9B", "#5B6ABF"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export interface TransactionComposerRef {
  // Sama dengan TransactionFormRef: validasi utang butuh data async, jadi dipanggil pemanggil sebelum menyimpan.
  validateDebtFields: (values: TransactionFormOutput) => string | null;
}

interface TransactionComposerProps {
  defaultValues: TransactionFormValues;
  onSubmit: (values: TransactionFormOutput) => void;
  onClose: () => void;
  isPending: boolean;
  attachments: PendingAttachment[];
  onAttachmentsChange: (attachments: PendingAttachment[]) => void;
}

function dateChipLabel(value: Date): string {
  if (toLocalDate(value) === toLocalDate()) return "Hari ini";
  return `${value.getDate()} ${MONTHS[value.getMonth()]}`;
}

// Layar tambah transaksi ala desain baru: nominal besar di latar warna tipe, kategori sebagai ubin, dan kalkulator
// menempel di bawah. Aturan datanya sama dengan TransactionForm (dipakai layar edit).
export const TransactionComposer = forwardRef<TransactionComposerRef, TransactionComposerProps>(
  function TransactionComposer(
    { defaultValues, onSubmit, onClose, isPending, attachments, onAttachmentsChange },
    ref
  ) {
    const db = useDatabase();
    const insets = useSafeAreaInsets();
    const form = useForm<TransactionFormValues, unknown, TransactionFormOutput>({
      resolver: zodResolver(transactionSchema),
      defaultValues,
    });
    const { control, setValue, formState } = form;
    const type = useWatch({ control, name: "type" });
    const accountId = useWatch({ control, name: "account_id" });
    const transferAccountId = useWatch({ control, name: "transfer_account_id" });
    const contactId = useWatch({ control, name: "contact_id" });
    const categoryId = useWatch({ control, name: "category_id" });
    const note = useWatch({ control, name: "note" });
    const amount = useWatch({ control, name: "amount" });
    const unit = useWatch({ control, name: "unit" });
    const rate = useWatch({ control, name: "rate" });
    const labelNames = useWatch({ control, name: "label_names" });
    const description = useWatch({ control, name: "description" });
    const style = TYPES.find((item) => item.value === type) ?? TYPES[0];

    const [expression, setExpression] = useState(() =>
      Number(defaultValues.amount) > 0 ? String(defaultValues.amount) : ""
    );
    const [showDescription, setShowDescription] = useState(false);
    const [accountName, setAccountName] = useState<string | null>(null);
    // Kategori yang dipilih dari daftar lengkap, termasuk yang baru dibuat dan belum ada di hasil query.
    const [pickedCategory, setPickedCategory] = useState<CategoryShortcut | null>(null);

    const accountSheet = useRef<AccountPickerSheetRef>(null);
    const transferSheet = useRef<AccountPickerSheetRef>(null);
    const categorySheet = useRef<CategoryPickerSheetRef>(null);
    const labelSheet = useRef<LabelPickerSheetRef>(null);
    const attachmentSheet = useRef<AttachmentSourceSheetRef>(null);

    const debt = useTransactionDebtFields({ type, accountId, transferAccountId, contactId });
    const { forexKind, currency } = useTransactionForexFields({ type, accountId, transferAccountId });
    const categories = useCategoryShortcuts(type === "income" ? "income" : "expense");
    const accounts = useAccountShortcuts();

    useImperativeHandle(ref, () => ({ validateDebtFields: debt.validateDebtFields }), [debt.validateDebtFields]);

    // Kategori milik tipe lama tidak boleh ikut tersimpan.
    const previousType = useRef(type);
    useEffect(() => {
      if (previousType.current === type) return;
      previousType.current = type;
      setValue("category_id", null);
    }, [setValue, type]);

    // Nominal valas tidak diketik: selalu unit × kurs. Selain itu nominal mengikuti kalkulator.
    useEffect(() => {
      if (forexKind) setValue("amount", Number(unit ?? 0) * Number(rate ?? 0));
      else setValue("amount", calculatorValue(expression) ?? 0);
    }, [setValue, forexKind, unit, rate, expression]);

    useEffect(() => {
      let cancelled = false;
      db.getFirstAsync<{ name: string }>("SELECT name FROM accounts WHERE id = ?", [accountId]).then((row) => {
        if (!cancelled) setAccountName(row?.name ?? null);
      });
      return () => {
        cancelled = true;
      };
    }, [db, accountId]);

    function handleKey(key: string) {
      if (key === "back") setExpression((prev) => prev.slice(0, -1));
      else if (key === "clear") setExpression("");
      else if (key === "equals") {
        const value = calculatorValue(expression);
        if (value !== null) setExpression(value > 0 ? String(Math.round(value * 100) / 100) : "");
      } else setExpression((prev) => pressCalculatorKey(prev, key));
    }

    const invalidExpression = !forexKind && calculatorValue(expression) === null;
    const submit = form.handleSubmit((values) => {
      if (invalidExpression) return;
      onSubmit(values);
    });

    const allCategories =
      pickedCategory && !categories.data.some((item) => item.id === pickedCategory.id)
        ? [...categories.data, pickedCategory]
        : categories.data;
    const categoryItems: Shortcut[] = visibleShortcuts(allCategories, categoryId, 7).map((category) => {
      const { glyph, label } = splitCategoryName(category.name);
      const index = allCategories.findIndex((item) => item.id === category.id);
      return {
        id: category.id,
        label,
        color: TILE_COLORS[index % TILE_COLORS.length],
        icon: <Text className="text-lg font-extrabold text-white">{glyph}</Text>,
      };
    });

    const transferChoices = accounts.data.filter((account) => account.id !== accountId);
    const transferItems: Shortcut[] = visibleShortcuts(transferChoices, transferAccountId, 7).map((account) => ({
      id: account.id,
      label: account.name,
      color:
        ACCOUNT_COLORS[account.color ?? ""]?.hex ??
        TILE_COLORS[transferChoices.indexOf(account) % TILE_COLORS.length],
      icon: createElement(resolveAccountIcon(account.icon), { size: 20, color: "#FFFFFF" }),
    }));

    const errors = [
      invalidExpression ? "Hitungan tidak bisa diselesaikan" : null,
      ...(["amount", "account_id", "transfer_account_id", "note", "date"] as const).map(
        (name) => formState.errors[name]?.message
      ),
    ].filter(Boolean);

    return (
      <FormProvider {...form}>
        <View style={{ backgroundColor: style.color, flexGrow: 1 }}>
          <View className="flex-row items-center gap-3 px-4" style={{ paddingTop: insets.top + 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              onPress={onClose}
              className="size-11 items-center justify-center"
            >
              <X size={24} color="#FFFFFF" />
            </Pressable>
            <View className="ml-2 flex-row rounded-3xl bg-white p-1">
              {TYPES.map((item) => (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.value === type }}
                  onPress={() => setValue("type", item.value)}
                  className="h-9 justify-center rounded-full px-4"
                  style={item.value === type ? { backgroundColor: item.color } : undefined}
                >
                  <Text className={`text-[13px] font-bold ${item.value === type ? "text-white" : "text-neutral-900"}`}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="grow items-center justify-center gap-1 px-5 py-4">
            <Pressable
              accessibilityRole="button"
              onPress={() => accountSheet.current?.present()}
              className="h-8 flex-row items-center gap-1"
            >
              <Text className="text-[13px] text-white">
                {accountName ? `${style.accountPrefix} ${accountName}` : "Pilih akun"}
              </Text>
              <ChevronDown size={14} color="#FFFFFF" />
            </Pressable>
            <Text className="min-h-5 text-sm font-semibold text-white">
              {!forexKind && /\d[+\-*/]/.test(expression) ? formatExpression(expression) : " "}
            </Text>
            <Text className="text-[42px] font-extrabold text-white" numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(Number(amount) || 0)}
            </Text>
            <TextInput
              accessibilityLabel="Catatan"
              value={note}
              onChangeText={(next) => setValue("note", next, { shouldValidate: formState.isSubmitted })}
              placeholder="Tulis catatan…"
              placeholderTextColor="#77758F"
              className="h-10 w-60 rounded-full bg-white px-4 py-0 text-center text-[13px] text-neutral-900"
            />
          </View>

          <View className="gap-3 rounded-t-[28px] bg-white px-4 pt-4" style={{ paddingBottom: insets.bottom + 16 }}>
            <Text className="text-sm font-extrabold text-neutral-900">{style.question}</Text>

            {type === "transfer" ? (
              <ShortcutGrid
                items={transferItems}
                selectedId={transferAccountId}
                onSelect={(item) => setValue("transfer_account_id", item.id)}
                moreLabel="Akun lain"
                onMore={() => transferSheet.current?.present()}
              />
            ) : (
              <ShortcutGrid
                items={categoryItems}
                selectedId={categoryId}
                onSelect={(item) => setValue("category_id", categoryId === item.id ? null : item.id)}
                moreLabel="Lainnya"
                onMore={() => categorySheet.current?.present()}
              />
            )}

            {forexKind && (
              <View className="gap-3">
                <FormFieldNumber form={form} name="unit" label={`Jumlah ${currency}`} placeholder="Mis. 50" grouped decimal />
                <FormFieldNumber
                  form={form}
                  name="rate"
                  label={`Kurs per ${currency}`}
                  placeholder="Mis. 16.250"
                  prefix="Rp"
                  grouped
                  decimal
                />
                <Text className="text-xs text-neutral-500">
                  {forexKind === "sale"
                    ? "Modal rata-rata keluar dari akun valas, selisih kursnya dicatat di akun kas."
                    : "Modal akun valas bertambah sebesar nominal di atas."}
                </Text>
              </View>
            )}
            {debt.involvesDebtAccount && <FormFieldContact control={control} />}
            {debt.needsDebtAction && debt.settlementDirection && (
              <FieldDebtAction control={control} ongoingDebts={debt.ongoingDebts} direction={debt.settlementDirection} />
            )}

            {attachments.length > 0 && (
              <View className="flex-row flex-wrap gap-2">
                {attachments.map((attachment) => (
                  <PendingAttachmentThumbnail
                    key={attachment.id}
                    attachment={attachment}
                    onRemove={() => onAttachmentsChange(attachments.filter((item) => item.id !== attachment.id))}
                  />
                ))}
              </View>
            )}

            <View className="flex-row flex-wrap gap-1.5">
              <FormFieldDate
                form={form}
                name="date"
                label="Tanggal"
                renderTrigger={(open, value) => (
                  <Chip Icon={Calendar} onPress={open}>
                    {dateChipLabel(value)}
                  </Chip>
                )}
              />
              <Chip Icon={Tag} active={labelNames.length > 0} onPress={() => labelSheet.current?.present()}>
                {labelNames.length > 0 ? labelNames.join(", ") : "Label"}
              </Chip>
              <Chip Icon={Paperclip} active={attachments.length > 0} onPress={() => attachmentSheet.current?.present()}>
                Foto
              </Chip>
              <Chip Icon={TextIcon} active={Boolean(description)} onPress={() => setShowDescription((prev) => !prev)}>
                Deskripsi
              </Chip>
            </View>

            {showDescription && <FormFieldDescription form={form} name="description" label="Deskripsi (opsional)" />}

            <Keypad onPress={handleKey} disabled={forexKind !== null} />

            {errors.length > 0 && <Text className="text-sm text-red-600">{errors.join(". ")}</Text>}

            <Pressable
              accessibilityRole="button"
              disabled={isPending}
              onPress={() => submit()}
              className="h-12 items-center justify-center rounded-full bg-navy disabled:opacity-50"
            >
              <Text className="text-[15px] font-extrabold text-white">{isPending ? "Menyimpan..." : "Simpan"}</Text>
            </Pressable>
          </View>
        </View>

        <AccountPickerSheet
          ref={accountSheet}
          onSelect={(account) => setValue("account_id", account.id, { shouldValidate: formState.isSubmitted })}
        />
        <AccountPickerSheet ref={transferSheet} onSelect={(account) => setValue("transfer_account_id", account.id)} />
        <CategoryPickerSheet
          ref={categorySheet}
          type={type === "income" ? "income" : "expense"}
          onSelect={(category) => {
            setPickedCategory(category);
            setValue("category_id", category.id);
          }}
        />
        <LabelPickerSheet
          ref={labelSheet}
          scope="transaction_category"
          selected={labelNames}
          onChange={(names) => setValue("label_names", names)}
        />
        <AttachmentSourceSheet
          ref={attachmentSheet}
          onPick={(input) => onAttachmentsChange([...attachments, toPendingAttachment(input)])}
        />
      </FormProvider>
    );
  }
);

function Chip({
  Icon,
  active,
  onPress,
  children,
}: {
  Icon: LucideIcon;
  active?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`h-9 flex-row items-center gap-1.5 rounded-full px-3 ${active ? "bg-neutral-200" : "bg-neutral-50"}`}
    >
      <Icon size={14} color="#24223F" />
      <Text className="max-w-32 text-xs font-bold text-neutral-900" numberOfLines={1}>
        {children}
      </Text>
    </Pressable>
  );
}

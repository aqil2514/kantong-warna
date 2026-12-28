import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Paperclip,
  Pencil,
  Shapes,
  Tag,
  Text as TextIcon,
  Wallet,
} from "lucide-react-native";
import { OptionPicker, type OptionPickerRef } from "@/components/query/shared/option-picker";
import { applyKeypadKey, calculatorValue, formatExpression } from "@/components/forms/form-fields/calculator-input";
import { FormFieldDate, FormFieldDescription } from "@/components/forms/form-fields";
import { useDismissOnBack } from "@/components/use-dismiss-on-back";
import { AccountPickerSheet, type AccountPickerSheetRef } from "@/features/accounts/content/account-picker-sheet";
import { BudgetField } from "@/features/budgets/budget-field";
import {
  CategoryPickerSheet,
  type CategoryPickerSheetRef,
} from "@/features/categories/content/category-picker-sheet";
import { LabelPickerSheet, type LabelPickerSheetRef } from "@/features/labels/field/label-picker-sheet";
import { descriptionToPlainText, formatCurrency } from "@/lib/utils";
import { AttachmentUploader } from "@/shared/attachments";
import { Keypad } from "../composer/keypad";
import { TYPES } from "../composer/transaction-types";
import { FieldDebtAction } from "../form/fields/field-debt-action";
import { FormFieldContact } from "../form/fields/form-field-contact";
import { transactionSchema, type TransactionFormOutput, type TransactionFormValues } from "../form/schema";
import { useTransactionDebtFields } from "../form/use-transaction-debt-fields";
import { useTransactionForexFields } from "../form/use-transaction-forex-fields";
import { applyFieldKey } from "../form/field-keys";
import { ForexAmountFields, type ForexField } from "../form/forex-amount-fields";
import { DetailRow } from "./detail-row";
import { useRowName } from "./use-row-name";

const TYPE_NAMES = { expense: "Pengeluaran", income: "Pemasukan", transfer: "Transfer" } as const;
const TYPE_OPTIONS = TYPES.map((item) => ({ value: item.value, label: TYPE_NAMES[item.value] }));

export interface TransactionEditorRef {
  // Validasi utang butuh data async, jadi dipanggil pemanggil sebelum menyimpan.
  validateDebtFields: (values: TransactionFormOutput) => string | null;
}

interface TransactionEditorProps {
  transactionId: string;
  defaultValues: TransactionFormValues;
  onSubmit: (values: TransactionFormOutput) => void;
  onDelete: () => void;
  onClose: () => void;
  isPending: boolean;
}

function dateTimeLabel(value: Date): string {
  const date = value.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const time = value.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
}

// Layar edit transaksi ala desain baru: nominal besar di kepala berwarna (diketuk untuk membuka kalkulator),
// isian berupa baris, dan tombol Hapus/Simpan menempel di bawah.
export const TransactionEditor = forwardRef<TransactionEditorRef, TransactionEditorProps>(
  function TransactionEditor({ transactionId, defaultValues, onSubmit, onDelete, onClose, isPending }, ref) {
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

    // null = keypad tertutup. Nominal tersimpan baru berubah kalau tombol keypad ditekan.
    const [expression, setExpression] = useState<string | null>(null);
    const [showDescription, setShowDescription] = useState(false);
    const [showAttachments, setShowAttachments] = useState(false);
    const [attachmentCount, setAttachmentCount] = useState(0);

    const typeSheet = useRef<OptionPickerRef>(null);
    const accountSheet = useRef<AccountPickerSheetRef>(null);
    const transferSheet = useRef<AccountPickerSheetRef>(null);
    const categorySheet = useRef<CategoryPickerSheetRef>(null);
    const labelSheet = useRef<LabelPickerSheetRef>(null);

    const debt = useTransactionDebtFields({ type, accountId, transferAccountId, contactId, transactionId });
    const { forexKind, currency } = useTransactionForexFields({ type, accountId, transferAccountId });
    const accountName = useRowName("accounts", accountId);
    const transferName = useRowName("accounts", transferAccountId);
    const categoryName = useRowName("categories", categoryId);

    useImperativeHandle(ref, () => ({ validateDebtFields: debt.validateDebtFields }), [debt.validateDebtFields]);

    // Kategori milik tipe lama tidak boleh ikut tersimpan.
    const previousType = useRef(type);
    useEffect(() => {
      if (previousType.current === type) return;
      previousType.current = type;
      setValue("category_id", null);
    }, [setValue, type]);

    // Nominal valas tidak diketik: selalu unit × kurs.
    useEffect(() => {
      if (!forexKind) return;
      setValue("amount", Number(unit ?? 0) * Number(rate ?? 0));
    }, [setValue, forexKind, unit, rate]);

    const amountLocked = debt.debtFieldsLocked || forexKind !== null;
    const keypadOpen = expression !== null && !amountLocked;
    // Kolom valas yang sedang diisi; keypad-nya memakai tempat yang sama dengan kalkulator nominal.
    const [forexField, setForexField] = useState<ForexField | null>(null);
    const fieldKeypadOpen = forexKind !== null && forexField !== null;
    const closeKeypad = useCallback(() => {
      setExpression(null);
      setForexField(null);
    }, []);
    useDismissOnBack(keypadOpen || fieldKeypadOpen, closeKeypad);

    function handleFieldKey(key: string) {
      if (!forexField) return;
      if (key === "next") {
        setForexField(forexField === "unit" ? "rate" : null);
        return;
      }
      const next = applyFieldKey(String(form.getValues(forexField) ?? ""), key);
      setValue(forexField, next === "" ? null : next, { shouldValidate: formState.isSubmitted });
    }

    function handleKey(key: string) {
      const next = applyKeypadKey(expression ?? "", key);
      setExpression(next);
      setValue("amount", calculatorValue(next) ?? 0);
    }

    const invalidExpression = expression !== null && !forexKind && calculatorValue(expression) === null;
    const submit = form.handleSubmit((values) => {
      if (invalidExpression) return;
      onSubmit(values);
    });

    const errors = [
      invalidExpression ? "Hitungan tidak bisa diselesaikan" : null,
      ...(["unit", "rate", "amount", "account_id", "transfer_account_id", "note", "date"] as const).map(
        (name) => formState.errors[name]?.message
      ),
    ].filter(Boolean);

    return (
      <FormProvider {...form}>
        <View
          className="items-center gap-1 rounded-b-[28px] px-5 pb-5"
          style={{ backgroundColor: style.color, paddingTop: insets.top + 6 }}
        >
          <View className="flex-row items-center self-stretch">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              onPress={onClose}
              className="size-11 items-center justify-center"
            >
              <ArrowLeft size={24} color="#FFFFFF" />
            </Pressable>
            <Text className="flex-1 text-center text-base font-extrabold text-white">Edit transaksi</Text>
            <View className="w-11" />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ubah tipe transaksi"
            onPress={() => typeSheet.current?.present()}
            className="flex-row items-center gap-1 rounded-full bg-white px-3 py-1"
          >
            <Text className="text-xs font-bold" style={{ color: style.color }}>
              {TYPE_NAMES[type]}
            </Text>
            <ChevronDown size={12} color={style.color} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ubah nominal"
            disabled={amountLocked}
            onPress={() => setExpression(Number(amount) > 0 ? String(amount) : "")}
          >
            <Text className="text-[40px] font-extrabold text-white" numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(Number(amount) || 0)}
            </Text>
          </Pressable>
          <Text className="text-xs text-white">
            {forexKind ? "otomatis dari unit × kurs" : debt.debtFieldsLocked ? "nominal terkunci" : "ketuk nominal untuk ubah"}
          </Text>
        </View>

        <KeyboardAwareScrollView
          className="flex-1"
          contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 16 }}
          bottomOffset={20}
        >
          {debt.debtFieldsLocked && (
            <View className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5">
              <Text className="text-sm text-amber-800">
                Piutang/utang ini sudah menerima cicilan dari transaksi lain — nominal, akun, dan kontak tidak bisa
                diubah dari sini.
              </Text>
            </View>
          )}

          <DetailRow Icon={Pencil} label="Catatan">
            <TextInput
              accessibilityLabel="Catatan"
              value={note}
              onChangeText={(next) => setValue("note", next, { shouldValidate: formState.isSubmitted })}
              onFocus={closeKeypad}
              placeholder="Tulis catatan…"
              placeholderTextColor="#A5A3BA"
              className="p-0 text-sm font-bold text-neutral-900"
            />
          </DetailRow>

          <DetailRow
            Icon={Wallet}
            color="#3FA9F5"
            label="Akun"
            value={accountName}
            placeholder="Pilih akun"
            disabled={debt.debtFieldsLocked}
            onPress={() => accountSheet.current?.present()}
          />
          {type === "transfer" ? (
            <DetailRow
              Icon={Wallet}
              color="#22B88F"
              label="Akun tujuan"
              value={transferName}
              placeholder="Pilih akun"
              disabled={debt.debtFieldsLocked}
              onPress={() => transferSheet.current?.present()}
            />
          ) : (
            <DetailRow
              Icon={Shapes}
              label="Kategori"
              value={categoryName}
              placeholder="Pilih kategori"
              onPress={() => categorySheet.current?.present()}
            />
          )}

          <BudgetField form={form} forex={forexKind !== null} isExisting />

          {(forexKind || debt.involvesDebtAccount) && (
            <View className="gap-3 rounded-[20px] bg-white p-3">
              {forexKind && (
                <ForexAmountFields
                  currency={currency}
                  unit={unit}
                  rate={rate}
                  focused={forexField}
                  onFocus={(field) => {
                    Keyboard.dismiss();
                    setForexField(field);
                  }}
                  hint={
                    forexKind === "sale"
                      ? "Ubah unit atau kurs: modal dan selisih kurs ikut dihitung ulang."
                      : "Modal akun valas bertambah sebesar nominal di atas."
                  }
                />
              )}
              {debt.involvesDebtAccount && <FormFieldContact control={control} disabled={debt.debtFieldsLocked} />}
              {debt.needsDebtAction && debt.settlementDirection && (
                <FieldDebtAction
                  control={control}
                  ongoingDebts={debt.ongoingDebts}
                  direction={debt.settlementDirection}
                />
              )}
            </View>
          )}

          <FormFieldDate
            form={form}
            name="date"
            label="Tanggal"
            renderTrigger={(open, value) => (
              <DetailRow Icon={Calendar} label="Tanggal" value={dateTimeLabel(value)} onPress={open} />
            )}
          />
          <DetailRow
            Icon={Tag}
            label="Label"
            value={labelNames.map((name) => `#${name}`).join(" ")}
            placeholder="Tanpa label"
            onPress={() => labelSheet.current?.present()}
          />
          <DetailRow
            Icon={Paperclip}
            label="Lampiran"
            value={attachmentCount > 0 ? `${attachmentCount} lampiran` : null}
            placeholder="Belum ada"
            onPress={() => setShowAttachments((prev) => !prev)}
          />
          {/* Tetap terpasang saat tertutup supaya jumlah lampiran di baris atas selalu benar. */}
          <View className={showAttachments ? "rounded-[20px] bg-white p-3" : "hidden"}>
            <AttachmentUploader transactionId={transactionId} onCountChange={setAttachmentCount} />
          </View>
          <DetailRow
            Icon={TextIcon}
            label="Deskripsi"
            value={descriptionToPlainText(description).replace(/\s*\n\s*/g, " · ")}
            placeholder="Belum ada"
            onPress={() => setShowDescription((prev) => !prev)}
          />
          {showDescription && (
            <View className="rounded-[20px] bg-white p-3">
              <FormFieldDescription form={form} name="description" label="Deskripsi (opsional)" />
            </View>
          )}
        </KeyboardAwareScrollView>

        <View className="gap-2 rounded-t-3xl bg-white px-5 pt-3" style={{ paddingBottom: insets.bottom + 14 }}>
          {errors.length > 0 && <Text className="text-sm text-red-600">{errors.join(". ")}</Text>}
          {fieldKeypadOpen ? (
            <>
              <Keypad onPress={handleFieldKey} variant="fields" />
              <Pressable
                accessibilityRole="button"
                onPress={closeKeypad}
                className="h-12 items-center justify-center rounded-full bg-navy"
              >
                <Text className="text-[15px] font-extrabold text-white">OK</Text>
              </Pressable>
            </>
          ) : keypadOpen ? (
            <>
              <Text className="min-h-5 text-right text-[13px] text-neutral-600" numberOfLines={1}>
                {formatExpression(expression) || " "}
              </Text>
              <Keypad onPress={handleKey} />
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (!invalidExpression) setExpression(null);
                }}
                className="h-12 items-center justify-center rounded-full bg-navy"
              >
                <Text className="text-[15px] font-extrabold text-white">OK</Text>
              </Pressable>
            </>
          ) : (
            <View className="flex-row gap-2.5">
              <Pressable
                accessibilityRole="button"
                onPress={onDelete}
                className="h-12 items-center justify-center rounded-full border-2 border-red-200 px-5"
              >
                <Text className="text-sm font-extrabold text-red-700">Hapus</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isPending}
                onPress={() => submit()}
                className="h-12 flex-1 items-center justify-center rounded-full bg-navy disabled:opacity-50"
              >
                <Text className="text-[15px] font-extrabold text-white">{isPending ? "Menyimpan..." : "Simpan"}</Text>
              </Pressable>
            </View>
          )}
        </View>

        <OptionPicker
          ref={typeSheet}
          title="Tipe Transaksi"
          options={TYPE_OPTIONS}
          value={type}
          onSelect={(value) => setValue("type", value as TransactionFormValues["type"])}
        />
        <AccountPickerSheet
          ref={accountSheet}
          onSelect={(account) => setValue("account_id", account.id, { shouldValidate: formState.isSubmitted })}
        />
        <AccountPickerSheet ref={transferSheet} onSelect={(account) => setValue("transfer_account_id", account.id)} />
        <CategoryPickerSheet
          ref={categorySheet}
          type={type === "income" ? "income" : "expense"}
          onSelect={(category) => setValue("category_id", category.id)}
        />
        <LabelPickerSheet
          ref={labelSheet}
          scope="transaction_category"
          selected={labelNames}
          onChange={(names) => setValue("label_names", names)}
        />
      </FormProvider>
    );
  }
);

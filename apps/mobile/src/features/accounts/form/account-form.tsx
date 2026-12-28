import { createElement, useEffect, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { BaseForm } from "@/components/forms/base-form";
import { useCardStyle } from "@/components/forms/card-style";
import { resolveAccountColorHex } from "@/lib/account-colors";
import { resolveAccountIcon } from "@/lib/account-icons";
import {
  FormFieldChips,
  FormFieldNumber,
  FormFieldSelect,
  FormFieldText,
  FormFieldToggleGroup,
} from "@/components/forms/form-fields";
import { accountFormSchema, type AccountFormOutput, type AccountFormValues } from "./schema";
import { GroupSelectField } from "./fields/group-select";
import { IconPickerField } from "./fields/icon-picker";
import { ColorPickerField } from "./fields/color-picker";
import { LabelsField } from "@/features/labels/field/labels-field";

const KIND_OPTIONS = [
  { value: "account", label: "Akun" },
  { value: "group", label: "Grup Akun" },
];

const ACTIVE_OPTIONS = [
  { value: "true", label: "Aktif" },
  { value: "false", label: "Nonaktif" },
];

const ACCOUNT_TYPE_OPTIONS = [
  { value: "cash", label: "Kas" },
  { value: "debt", label: "Utang Piutang" },
  { value: "investment", label: "Investasi" },
  { value: "third_party", label: "Dana Pihak Ketiga" },
  { value: "forex", label: "Valas" },
];

const DIRECTION_OPTIONS = [
  { value: "receivable", label: "Piutang" },
  { value: "payable", label: "Utang" },
];

export function AccountForm({
  defaultValues,
  onSubmit,
  isPending,
  submitLabel,
  onDelete,
  hideKindToggle,
  hideAccountTypeToggle,
  hideInvestmentType,
  hideThirdPartyType,
  hideForexType,
  inBottomSheet,
  screenTitle,
  header,
  footerNote,
}: AccountFormProps) {
  return (
    <BaseForm
      schema={accountFormSchema}
      defaultValues={defaultValues}
      onSubmit={onSubmit}
      isPending={isPending}
      submitLabel={submitLabel}
      screenTitle={screenTitle}
      onDelete={onDelete}
      renderFooter={
        onDelete
          ? (submit) => (
              <View className="flex-row items-center justify-end gap-2 border-t border-neutral-200 pt-3">
                <Pressable
                  className="flex-row items-center gap-1.5 rounded-md border border-red-200 px-4 py-3"
                  onPress={onDelete}
                >
                  <Ionicons name="trash-outline" size={18} color="#E5533D" />
                  <Text className="font-medium text-red-600">Hapus</Text>
                </Pressable>
                <Pressable
                  className="flex-row items-center gap-1.5 rounded-md bg-neutral-900 px-4 py-3 disabled:opacity-50"
                  disabled={isPending}
                  onPress={submit}
                >
                  <Ionicons name="checkmark-outline" size={18} color="white" />
                  <Text className="font-medium text-white">
                    {isPending ? "Menyimpan..." : (submitLabel ?? "Simpan")}
                  </Text>
                </Pressable>
              </View>
            )
          : undefined
      }
    >
      {(form) => (
        <>
          {header}
          <AccountFormFields
          form={form}
          hideKindToggle={hideKindToggle}
          hideAccountTypeToggle={hideAccountTypeToggle}
          hideInvestmentType={hideInvestmentType}
          hideThirdPartyType={hideThirdPartyType}
          hideForexType={hideForexType}
          inBottomSheet={inBottomSheet}
        />
          {footerNote}
        </>
      )}
    </BaseForm>
  );
}

interface AccountFormProps {
  defaultValues: AccountFormValues;
  onSubmit: (values: AccountFormOutput) => void;
  isPending: boolean;
  submitLabel?: string;
  onDelete?: () => void;
  hideKindToggle?: boolean;
  hideAccountTypeToggle?: boolean;
  // Dipakai picker akun di form transaksi: akun investasi permanen hanya lewat layar Investasi.
  hideInvestmentType?: boolean;
  // Idem: dana pihak ketiga permanen hanya lewat layar Dana Pihak Ketiga.
  hideThirdPartyType?: boolean;
  // Idem: valas permanen hanya lewat layar Valas.
  hideForexType?: boolean;
  inBottomSheet?: boolean;
  // Diisi: form jadi satu layar penuh gaya desain baru.
  screenTitle?: string;
  // Isi tambahan di atas isian (mis. kartu saldo di layar edit).
  header?: ReactNode;
  // Isi tambahan di bawah isian.
  footerNote?: ReactNode;
}

// Pratinjau kantong yang sedang dibuat.
function AccountPreview({ form }: { form: UseFormReturn<AccountFormValues, unknown, AccountFormOutput> }) {
  const [name, icon, color] = useWatch({ control: form.control, name: ["name", "icon", "color"] });

  return (
    <View className="flex-row items-center gap-3 rounded-3xl bg-navy px-4 py-3.5">
      <View
        className="size-12 items-center justify-center rounded-[15px]"
        style={{ backgroundColor: resolveAccountColorHex(color ?? null) }}
      >
        {createElement(resolveAccountIcon(icon ?? null), { size: 24, color: "#FFFFFF" })}
      </View>
      <View className="flex-1">
        <Text className="text-xs" style={{ color: "#C9C7E4" }}>
          Pratinjau kantong
        </Text>
        <Text className="text-lg font-extrabold text-white" numberOfLines={1}>
          {name || "Dompet Baru"}
        </Text>
      </View>
    </View>
  );
}

function AccountFields({
  form,
  hideAccountTypeToggle,
  hideInvestmentType,
  hideThirdPartyType,
  hideForexType,
  inBottomSheet,
}: {
  form: UseFormReturn<AccountFormValues, unknown, AccountFormOutput>;
  hideAccountTypeToggle?: boolean;
  hideInvestmentType?: boolean;
  hideThirdPartyType?: boolean;
  hideForexType?: boolean;
  inBottomSheet?: boolean;
}) {
  const accountType = useWatch({ control: form.control, name: "account_type" });
  const card = useCardStyle();
  const typeOptions = ACCOUNT_TYPE_OPTIONS.filter(
    (option) =>
      !(hideInvestmentType && option.value === "investment") &&
      !(hideThirdPartyType && option.value === "third_party") &&
      !(hideForexType && option.value === "forex")
  );
  const Choice = card ? FormFieldChips : FormFieldToggleGroup;

  useEffect(() => {
    if (accountType === "third_party" || accountType === "forex") form.setValue("initial_balance", 0);
  }, [accountType, form]);

  return (
    <>
      {!hideAccountTypeToggle &&
        (card ? (
          <FormFieldChips form={form} name="account_type" label="Tipe akun" options={typeOptions} />
        ) : (
          <FormFieldSelect form={form} name="account_type" label="Tipe Akun" options={typeOptions} />
        ))}

      {accountType === "debt" && <Choice form={form} name="direction" label="Arah" options={DIRECTION_OPTIONS} />}

      {accountType === "investment" && (
        <>
          <FormFieldText
            form={form}
            name="unit_label"
            label="Satuan Unit"
            placeholder="Mis. unit, lembar, gram"
            inBottomSheet={inBottomSheet}
          />
          <FormFieldNumber
            form={form}
            name="current_market_value"
            label="Nilai Pasar Terkini"
            placeholder="0"
            prefix="Rp"
            grouped
            inBottomSheet={inBottomSheet}
          />
        </>
      )}

      {accountType === "forex" && (
        <>
          <FormFieldText
            form={form}
            name="forex_country"
            label="Negara"
            placeholder="Mis. Amerika Serikat"
            inBottomSheet={inBottomSheet}
          />
          <FormFieldText
            form={form}
            name="forex_currency"
            label="Mata Uang"
            placeholder="Mis. USD"
            inBottomSheet={inBottomSheet}
          />
          <FormFieldNumber
            form={form}
            name="forex_current_rate"
            label="Kurs Terkini (Rp per 1 unit)"
            placeholder="0"
            prefix="Rp"
            grouped
            inBottomSheet={inBottomSheet}
          />
        </>
      )}

      <IconPickerField />

      <ColorPickerField />

      <GroupSelectField />

      {accountType !== "third_party" && accountType !== "forex" && (
        <FormFieldNumber
          form={form}
          name="initial_balance"
          label="Saldo Awal"
          placeholder="0"
          prefix="Rp"
          grouped
          inBottomSheet={inBottomSheet}
        />
      )}

      <FormFieldText
        form={form}
        name="description"
        label="Deskripsi"
        placeholder="Opsional"
        multiline
        inBottomSheet={inBottomSheet}
      />

      {!inBottomSheet && <LabelsField scope="account" />}

      <Choice form={form} name="is_active" label="Status" options={ACTIVE_OPTIONS} />
    </>
  );
}

function AccountFormFields({
  form,
  hideKindToggle,
  hideAccountTypeToggle,
  hideInvestmentType,
  hideThirdPartyType,
  hideForexType,
  inBottomSheet,
}: {
  form: UseFormReturn<AccountFormValues, unknown, AccountFormOutput>;
  hideKindToggle?: boolean;
  hideAccountTypeToggle?: boolean;
  hideInvestmentType?: boolean;
  hideThirdPartyType?: boolean;
  hideForexType?: boolean;
  inBottomSheet?: boolean;
}) {
  const kind = useWatch({ control: form.control, name: "kind" });
  const card = useCardStyle();

  return (
    <>
      {!hideKindToggle && <FormFieldToggleGroup form={form} name="kind" options={KIND_OPTIONS} />}

      {card && !hideKindToggle && kind === "account" && <AccountPreview form={form} />}

      <FormFieldText
        form={form}
        name="name"
        label={kind === "group" && hideKindToggle ? "Nama grup" : "Nama"}
        placeholder={kind === "group" ? "Mis. E-Wallet" : "Mis. Dompet"}
        inBottomSheet={inBottomSheet}
      />

      {kind === "account" && (
        <AccountFields
          form={form}
          hideAccountTypeToggle={hideAccountTypeToggle}
          hideInvestmentType={hideInvestmentType}
          hideThirdPartyType={hideThirdPartyType}
          hideForexType={hideForexType}
          inBottomSheet={inBottomSheet}
        />
      )}
    </>
  );
}
import { useState } from "react";
import { Text, View } from "react-native";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { BaseForm } from "@/components/forms/base-form";
import { FormFieldDate, FormFieldNumber, FormFieldText } from "@/components/forms/form-fields";
import { formatCurrency } from "@/lib/utils";
import { HoldingCard } from "../content/holding-card";
import { SellAllCheckbox } from "./sell-all-checkbox";
import { writeOffFormSchema, type WriteOffFormOutput, type WriteOffFormValues } from "./schema";

type WriteOffFormProps = {
  defaultValues: WriteOffFormValues;
  accountName: string;
  unitLabel: string;
  remainingUnit: number;
  averageCost: number;
  onSubmit: (values: WriteOffFormOutput) => void;
  isPending: boolean;
};

type FieldsProps = Pick<WriteOffFormProps, "accountName" | "unitLabel" | "remainingUnit" | "averageCost"> & {
  form: UseFormReturn<WriteOffFormValues, unknown, WriteOffFormOutput>;
};

export function WriteOffForm({ defaultValues, onSubmit, isPending, ...rest }: WriteOffFormProps) {
  return (
    <BaseForm
      schema={writeOffFormSchema}
      defaultValues={defaultValues}
      onSubmit={onSubmit}
      isPending={isPending}
      submitLabel="Simpan write-off"
      screenTitle="Write-off unit"
    >
      {(form) => <WriteOffFormFields form={form} {...rest} />}
    </BaseForm>
  );
}

function WriteOffFormFields({ form, accountName, unitLabel, remainingUnit, averageCost }: FieldsProps) {
  const unit = useWatch({ control: form.control, name: "unit" });
  const [writeOffAll, setWriteOffAll] = useState(false);
  const unitName = unitLabel || "unit";

  function handleWriteOffAll(next: boolean) {
    setWriteOffAll(next);
    form.setValue("unit", next ? remainingUnit : null, { shouldValidate: true, shouldDirty: true });
  }

  const unitNumber = Number(unit);
  const loss = unitNumber > 0 ? averageCost * unitNumber : null;

  return (
    <>
      <HoldingCard
        accountName={accountName}
        action="dihapus"
        remainingUnit={remainingUnit}
        unitLabel={unitLabel}
        averageCost={averageCost}
      />
      <Text className="text-xs leading-5 text-neutral-600">
        Untuk unit yang hilang tanpa uang masuk (hibah keluar, delisting). Dicatat sebagai pengeluaran di akun
        investasi ini, tanpa menyentuh kas.
      </Text>

      <FormFieldNumber
        form={form}
        name="unit"
        label={`Jumlah ${unitName} hilang`}
        placeholder="0"
        decimal
        disabled={writeOffAll}
      />
      <SellAllCheckbox
        checked={writeOffAll}
        remainingUnit={remainingUnit}
        unitLabel={unitLabel}
        onChange={handleWriteOffAll}
      />
      {loss != null && (
        <View className="rounded-[18px] bg-red-100 px-3.5 py-3">
          <Text className="text-[13px] font-bold text-red-700">
            {`Kerugian diakui ${formatCurrency(loss)} (average cost × unit), dihitung otomatis.`}
          </Text>
        </View>
      )}

      <FormFieldDate form={form} name="date" label="Tanggal" />
      <FormFieldText form={form} name="note" label="Catatan (opsional)" placeholder="Mis. Delisting" />
    </>
  );
}

import { Text } from "react-native";
import { BaseForm } from "@/components/forms/base-form";
import { FormFieldChips, FormFieldText } from "@/components/forms/form-fields";
import { categorySchema } from "./schema";
import { ParentCategoryField } from "./fields/parent-category";
import { LabelsField } from "@/features/labels/field/labels-field";
import { CategoryFormProps } from "../types";

const TYPE_OPTIONS = [
  { value: "income", label: "Pemasukan" },
  { value: "expense", label: "Pengeluaran" },
];

export function CategoryForm({
  defaultValues,
  onSubmit,
  isPending,
  submitLabel,
  excludeId,
  onDelete,
  screenTitle,
}: CategoryFormProps) {
  return (
    <BaseForm
      schema={categorySchema}
      defaultValues={defaultValues}
      onSubmit={onSubmit}
      isPending={isPending}
      submitLabel={submitLabel}
      screenTitle={screenTitle}
      onDelete={onDelete}
    >
      {(form) => (
        <>
          <FormFieldChips form={form} name="type" label="Tipe" options={TYPE_OPTIONS} />

          <FormFieldText
            form={form}
            name="name"
            label="Nama"
            placeholder="Mis. Makanan"
          />

          <ParentCategoryField excludeId={excludeId} />

          <LabelsField scope="transaction_category" />

          {!onDelete && (
            <Text className="text-xs text-neutral-600">
              Pilih kategori induk untuk menjadikannya sub-kategori.
            </Text>
          )}
        </>
      )}
    </BaseForm>
  );
}



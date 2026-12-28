import { View } from "react-native";
import { BaseForm } from "@/components/forms/base-form";
import { FormFieldDate, FormFieldText } from "@/components/forms/form-fields";
import { categoryPeriodSchema } from "./schema";
import { CategoryMultiSelectField } from "./fields/category-multi-select";
import type { CategoryPeriodFormProps } from "../types";

export function CategoryPeriodForm({
  defaultValues,
  onSubmit,
  isPending,
  submitLabel,
  onDelete,
  screenTitle,
}: CategoryPeriodFormProps) {
  return (
    <BaseForm
      schema={categoryPeriodSchema}
      defaultValues={defaultValues}
      onSubmit={onSubmit}
      isPending={isPending}
      submitLabel={submitLabel}
      screenTitle={screenTitle}
      onDelete={onDelete}
    >
      {(form) => (
        <>
          <FormFieldText form={form} name="name" label="Nama periode" placeholder="Mis. Panen 2026" />

          <CategoryMultiSelectField />

          <View className="flex-row gap-2">
            <View className="flex-1">
              <FormFieldDate form={form} name="start_date" label="Tanggal mulai" mode="date" />
            </View>
            <View className="flex-1">
              <FormFieldDate form={form} name="end_date" label="Tanggal selesai" mode="date" />
            </View>
          </View>
        </>
      )}
    </BaseForm>
  );
}

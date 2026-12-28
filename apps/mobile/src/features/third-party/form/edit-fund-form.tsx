import type { ReactNode } from "react";
import { BaseForm } from "@/components/forms/base-form";
import { FormFieldDate, FormFieldAmount, FormFieldText } from "@/components/forms/form-fields";
import { editFundFormSchema, type EditFundFormOutput, type EditFundFormValues } from "./schema";

type EditFundFormProps = {
  header: ReactNode;
  defaultValues: EditFundFormValues;
  onSubmit: (values: EditFundFormOutput) => void;
  isPending: boolean;
};

export function EditFundForm({ header, defaultValues, onSubmit, isPending }: EditFundFormProps) {
  return (
    <BaseForm
      schema={editFundFormSchema}
      defaultValues={defaultValues}
      onSubmit={onSubmit}
      isPending={isPending}
      submitLabel="Simpan perubahan"
      screenTitle="Edit riwayat"
    >
      {(form) => (
        <>
          {header}
          <FormFieldAmount form={form} name="amount" />
          <FormFieldDate form={form} name="date" label="Tanggal" />
          <FormFieldText form={form} name="note" label="Catatan (opsional)" placeholder="Opsional" />
        </>
      )}
    </BaseForm>
  );
}

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CardTextField } from "@/components/forms/card-text-field";
import { FormScreen } from "@/components/forms/form-screen";
import { contactSchema, type ContactFormOutput, type ContactFormValues } from "./schema";
import { ContactFormProps } from "../types";

export function ContactForm({ title, defaultValues, onSubmit, isPending, submitLabel = "Simpan", onDelete }: ContactFormProps) {
  const form = useForm<ContactFormValues, unknown, ContactFormOutput>({
    resolver: zodResolver(contactSchema),
    defaultValues,
  });

  useEffect(() => {
    form.reset(defaultValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultValues]);

  return (
    <FormScreen
      title={title}
      submitLabel={submitLabel}
      onSubmit={() => form.handleSubmit(onSubmit)()}
      isPending={isPending}
      onDelete={onDelete}
    >
      <CardTextField form={form} name="name" label="Nama" placeholder="Mis. Budi" />
      <CardTextField form={form} name="note" label="Catatan" placeholder="Catatan tambahan (opsional)" multiline />
    </FormScreen>
  );
}

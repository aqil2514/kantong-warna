import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { Text, View } from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChipGroup } from "@/components/chip-group";
import { CardTextField } from "@/components/forms/card-text-field";
import { FormScreen } from "@/components/forms/form-screen";
import { SCOPE_OPTIONS } from "../scope-options";
import { labelSchema, type LabelFormOutput, type LabelFormValues } from "./schema";
import type { LabelFormProps } from "../types";

export function LabelForm({
  title,
  defaultValues,
  onSubmit,
  isPending,
  submitLabel = "Simpan",
  onDelete,
  lockScope,
  error,
}: LabelFormProps) {
  const form = useForm<LabelFormValues, unknown, LabelFormOutput>({
    resolver: zodResolver(labelSchema),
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
      <CardTextField form={form} name="name" label="Nama" placeholder="Mis. Liburan" />
      <Controller
        control={form.control}
        name="scope"
        render={({ field }) => (
          <View className="gap-1.5">
            <Text className="text-xs font-bold text-neutral-600">Berlaku untuk</Text>
            <ChipGroup value={field.value} options={SCOPE_OPTIONS} onChange={field.onChange} disabled={lockScope} />
          </View>
        )}
      />
      {error && <Text className="text-xs text-red-700">{error}</Text>}
    </FormScreen>
  );
}

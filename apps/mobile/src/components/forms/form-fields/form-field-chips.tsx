import { Controller, type FieldPath, type FieldValues, type UseFormReturn } from "react-hook-form";
import { Text, View } from "react-native";
import { ChipGroup } from "@/components/chip-group";
import { CARD_LABEL_CLASS } from "../card-style";

// Pilihan tunggal berupa deretan chip (layar gaya desain baru).
export function FormFieldChips<TFieldValues extends FieldValues>({
  form,
  name,
  label,
  options,
}: {
  form: UseFormReturn<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <View className="gap-1.5">
          <Text className={CARD_LABEL_CLASS}>{label}</Text>
          <ChipGroup value={field.value ?? ""} options={options} onChange={field.onChange} />
          {fieldState.error && <Text className="text-xs text-red-700">{fieldState.error.message}</Text>}
        </View>
      )}
    />
  );
}

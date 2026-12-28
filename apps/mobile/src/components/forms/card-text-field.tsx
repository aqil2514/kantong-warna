import { Controller, type FieldPath, type FieldValues, type UseFormReturn } from "react-hook-form";
import { Text, TextInput, View } from "react-native";

type CardTextFieldProps<TFieldValues extends FieldValues> = {
  form: UseFormReturn<TFieldValues, unknown, any>;
  name: FieldPath<TFieldValues>;
  label: string;
  placeholder?: string;
  multiline?: boolean;
};

// Isian teks gaya desain baru: label kecil di atas kotak putih membulat.
export function CardTextField<TFieldValues extends FieldValues>({
  form,
  name,
  label,
  placeholder,
  multiline,
}: CardTextFieldProps<TFieldValues>) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <View className="gap-1.5">
          <Text className="text-xs font-bold text-neutral-600">{label}</Text>
          <TextInput
            ref={field.ref}
            accessibilityLabel={label}
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            placeholder={placeholder}
            placeholderTextColor="#77758F"
            multiline={multiline}
            textAlignVertical="center"
            className="min-h-[46px] rounded-2xl bg-white px-3.5 py-3 text-sm font-semibold text-neutral-900"
          />
          {fieldState.error && <Text className="text-xs text-red-700">{fieldState.error.message}</Text>}
        </View>
      )}
    />
  );
}

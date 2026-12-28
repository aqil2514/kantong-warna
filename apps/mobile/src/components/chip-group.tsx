import { Pressable, Text, View } from "react-native";

// Deretan chip pilihan tunggal (filter di layar daftar).
export function ChipGroup<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  // Pilihan terkunci: yang terpilih tetap terlihat, sisanya diredupkan.
  disabled?: boolean;
}) {
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            className={`h-9 justify-center rounded-full px-3.5 ${isActive ? "bg-navy" : "bg-white"} ${disabled && !isActive ? "opacity-50" : ""}`}
          >
            <Text className={`text-xs font-bold ${isActive ? "text-white" : "text-neutral-900"}`}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

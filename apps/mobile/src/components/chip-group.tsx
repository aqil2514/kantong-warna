import { Pressable, Text, View } from "react-native";

// Deretan chip pilihan tunggal (filter di layar daftar).
export function ChipGroup<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            onPress={() => onChange(option.value)}
            className={`h-9 justify-center rounded-full px-3.5 ${isActive ? "bg-navy" : "bg-white"}`}
          >
            <Text className={`text-xs font-bold ${isActive ? "text-white" : "text-neutral-900"}`}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

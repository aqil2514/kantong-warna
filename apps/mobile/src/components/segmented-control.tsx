import { Pressable, Text, View } from "react-native";

interface SegmentedControlProps<T extends string | number> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <View className="flex-row rounded-2xl bg-neutral-200 p-1">
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            key={option.value}
            className={`h-8 flex-1 items-center justify-center rounded-xl px-1 ${isActive ? "bg-white" : ""}`}
            onPress={() => onChange(option.value)}
          >
            <Text className="text-xs font-bold text-neutral-900" numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

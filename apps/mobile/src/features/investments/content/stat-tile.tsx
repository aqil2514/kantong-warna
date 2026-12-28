import { Text, View } from "react-native";

export function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 rounded-[18px] bg-white px-3.5 py-2.5">
      <Text className="text-[11px] text-neutral-600">{label}</Text>
      <Text className="text-[15px] font-extrabold text-neutral-900">{value}</Text>
    </View>
  );
}

import { Text, View } from "react-native";

export function StatTile({
  label,
  value,
  toneClass = "text-neutral-900",
}: {
  label: string;
  value: string;
  toneClass?: string;
}) {
  return (
    <View className="flex-1 rounded-[18px] bg-white px-3.5 py-2.5">
      <Text className="text-[11px] text-neutral-600">{label}</Text>
      <Text className={`text-[15px] font-extrabold ${toneClass}`}>{value}</Text>
    </View>
  );
}

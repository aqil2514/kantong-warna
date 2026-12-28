import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { CategoryPeriodListItem } from "../types";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function PeriodCard({ period }: { period: CategoryPeriodListItem }) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      className="gap-1.5 rounded-[22px] bg-white p-3.5"
      onPress={() =>
        router.push({ pathname: "/categories/periods/[id]/edit", params: { id: period.id } })
      }
    >
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="text-[15px] font-extrabold text-neutral-900">{period.name}</Text>
          <Text className="text-xs text-neutral-600">
            {formatDate(period.startDate)} – {formatDate(period.endDate)}
          </Text>
        </View>
        <View
          className="rounded-[10px] px-2.5 py-1"
          style={{ backgroundColor: period.isOngoing ? "#FFF3D6" : "#DDF6EE" }}
        >
          <Text className="text-[11px] font-bold" style={{ color: period.isOngoing ? "#7A4F00" : "#0B6E53" }}>
            {period.isOngoing ? "Berlangsung" : "Selesai"}
          </Text>
        </View>
      </View>
      <Text className="text-xs text-neutral-600" numberOfLines={2}>
        {period.categoryNames}
      </Text>
    </Pressable>
  );
}

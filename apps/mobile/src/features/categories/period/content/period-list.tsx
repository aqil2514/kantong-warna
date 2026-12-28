import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CategoryPeriodListItem } from "../types";
import { PeriodCard } from "./period-card";

export function PeriodList({
  periods,
  isLoading,
}: {
  periods: CategoryPeriodListItem[];
  isLoading: boolean;
}) {
  const insets = useSafeAreaInsets();

  if (!isLoading && periods.length === 0) {
    return (
      <View className="flex-1 items-center justify-center px-4">
        <Text className="text-neutral-500">Belum ada periode kategori.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={periods}
      keyExtractor={(period) => period.id}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      renderItem={({ item }) => <PeriodCard period={item} />}
    />
  );
}

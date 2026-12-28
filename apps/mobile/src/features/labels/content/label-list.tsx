import type { ReactElement } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Tag } from "lucide-react-native";
import { tileColorForId } from "@/features/transactions/composer/category-tile";
import { SCOPE_LABEL } from "../scope-options";
import type { LabelListItem } from "../types";

interface LabelListProps {
  labels: LabelListItem[];
  header: ReactElement;
  isLoading: boolean;
  hasAnyLabel: boolean;
  onPress: (id: string) => void;
}

export function LabelList({ labels, header, isLoading, hasAnyLabel, onPress }: LabelListProps) {
  const insets = useSafeAreaInsets();

  return (
    <FlatList
      data={labels}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
      contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        isLoading ? undefined : (
          <Text className="py-10 text-center text-neutral-500">
            {hasAnyLabel ? "Tidak ada label yang cocok dengan pencarian." : "Belum ada label."}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          className="min-h-14 flex-row items-center gap-3 rounded-[20px] bg-white py-2 pl-2.5 pr-3.5"
          onPress={() => onPress(item.id)}
        >
          <View
            className="size-10 items-center justify-center rounded-[14px]"
            style={{ backgroundColor: tileColorForId(item.id) }}
          >
            <Tag size={20} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
              {item.name.startsWith("#") ? item.name : `#${item.name}`}
            </Text>
            <Text className="text-xs text-neutral-600">{SCOPE_LABEL[item.scope]}</Text>
          </View>
          <ChevronRight size={16} color="#5F5D79" />
        </Pressable>
      )}
    />
  );
}

import type { ReactElement } from "react";
import { FlatList, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryListItem as CategoryListItemType } from "../types";
import { groupByParent } from "../utils/group-by-parent";
import { CategoryAccordionSection } from "./category-accordion-section";

interface CategoryListProps {
  categories: CategoryListItemType[];
  header: ReactElement;
  isLoading: boolean;
  hasAnyCategory: boolean;
  onToggleActive: (id: string, nextIsActive: boolean) => void;
}

export function CategoryList({
  categories,
  header,
  isLoading,
  hasAnyCategory,
  onToggleActive,
}: CategoryListProps) {
  const insets = useSafeAreaInsets();

  return (
    <FlatList
      data={groupByParent(categories)}
      keyExtractor={(section) => section.id}
      keyboardShouldPersistTaps="handled"
      // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        isLoading ? undefined : (
          <Text className="py-10 text-center text-neutral-500">
            {hasAnyCategory ? "Tidak ada kategori yang cocok dengan filter." : "Belum ada kategori."}
          </Text>
        )
      }
      renderItem={({ item: section }) => (
        <CategoryAccordionSection section={section} onToggleActive={onToggleActive} />
      )}
    />
  );
}

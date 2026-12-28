import { useMemo, useState } from "react";
import { View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { CategoryFilterBar } from "@/features/categories/content/category-filter-bar";
import { CategoryList } from "@/features/categories/content/category-list";
import { useCategories } from "@/features/categories/content/use-categories";
import { defaultCategoryFilter, filterCategories } from "@/features/categories/utils/filter-categories";

export default function CategoriesPage() {
  const router = useRouter();
  const { categories, isLoading, toggleActive } = useCategories();
  const [filter, setFilter] = useState(defaultCategoryFilter);

  const filteredCategories = useMemo(
    () => filterCategories(categories, filter),
    [categories, filter]
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Kategori" addLabel="Tambah kategori" onAdd={() => router.push("/categories/new")} />

        <CategoryList
          categories={filteredCategories}
          header={<CategoryFilterBar filter={filter} onChange={setFilter} />}
          isLoading={isLoading}
          hasAnyCategory={categories.length > 0}
          onToggleActive={toggleActive}
        />
      </View>
    </>
  );
}

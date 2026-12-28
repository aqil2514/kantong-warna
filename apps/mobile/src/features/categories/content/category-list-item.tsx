import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ToggleSwitch } from "@/components/toggle-switch";
import { CategoryListItem as CategoryListItemType } from "../types";

// Baris sub-kategori di dalam kartu induknya; tipe mengikuti badge induk.
export function CategoryListItem({
  category,
  onToggleActive,
}: {
  category: CategoryListItemType;
  onToggleActive: (id: string, nextIsActive: boolean) => void;
}) {
  const router = useRouter();

  return (
    <View className="min-h-11 flex-row items-center gap-2.5 border-t border-neutral-100 pl-[52px] pr-1">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/categories/[id]/edit", params: { id: category.id } })}
        className={`min-h-11 flex-1 justify-center ${category.isActive ? "" : "opacity-50"}`}
      >
        <Text className="text-[13px] font-semibold text-neutral-900">{category.name}</Text>
      </Pressable>
      <ToggleSwitch
        accessibilityLabel={`${category.isActive ? "Nonaktifkan" : "Aktifkan"} ${category.name}`}
        value={category.isActive}
        onToggle={() => onToggleActive(category.id, !category.isActive)}
      />
    </View>
  );
}

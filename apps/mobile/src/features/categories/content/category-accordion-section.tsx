import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Badge } from "@/components/badge";
import { ToggleSwitch } from "@/components/toggle-switch";
import { splitCategoryName, tileColorForId } from "@/features/transactions/composer/category-tile";
import { CategorySection } from "../utils/group-by-parent";
import { CategoryListItem } from "./category-list-item";

const TYPE_LABEL = {
  income: "Masuk",
  expense: "Keluar",
};

export function CategoryAccordionSection({
  section,
  onToggleActive,
}: {
  section: CategorySection;
  onToggleActive: (id: string, nextIsActive: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { categoryId } = section;
  const { glyph, label } = splitCategoryName(section.title);
  const toggleOpen = () => setOpen((prev) => !prev);
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <View className="rounded-[22px] bg-white py-1 pl-2.5 pr-2">
      <View className="min-h-[52px] flex-row items-center gap-2.5">
        {/* Section "Lainnya" (anak tanpa induk) tidak punya baris kategori untuk diedit. */}
        <Pressable
          accessibilityRole="button"
          onPress={
            categoryId != null
              ? () => router.push({ pathname: "/categories/[id]/edit", params: { id: categoryId } })
              : toggleOpen
          }
          className={`flex-1 flex-row items-center gap-2.5 py-1 ${section.isActive ? "" : "opacity-50"}`}
        >
          <View
            className="size-10 items-center justify-center rounded-[14px]"
            style={{ backgroundColor: tileColorForId(section.id) }}
          >
            <Text className="text-lg font-extrabold text-white">{glyph}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
              {label}
            </Text>
            <Text className="text-[11px] text-neutral-600">
              {section.isStandalone ? "Tanpa sub-kategori" : `${section.data.length} sub-kategori`}
            </Text>
          </View>
        </Pressable>
        <Badge label={TYPE_LABEL[section.type]} variant={section.type} />
        {categoryId != null && (
          <ToggleSwitch
            accessibilityLabel={`${section.isActive ? "Nonaktifkan" : "Aktifkan"} ${label}`}
            value={section.isActive}
            onToggle={() => onToggleActive(categoryId, !section.isActive)}
          />
        )}
        {section.isStandalone ? (
          <View className="w-7" />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${open ? "Tutup" : "Buka"} ${label}`}
            accessibilityState={{ expanded: open }}
            onPress={toggleOpen}
            className="h-11 w-7 items-center justify-center"
          >
            <Chevron size={18} color="#24223F" />
          </Pressable>
        )}
      </View>

      {open &&
        !section.isStandalone &&
        section.data.map((item) => (
          <CategoryListItem key={item.id} category={item} onToggleActive={onToggleActive} />
        ))}
    </View>
  );
}

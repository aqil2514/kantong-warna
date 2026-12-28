import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Controller, useFormContext } from "react-hook-form";
import { Check, TrendingDown, TrendingUp } from "lucide-react-native";
import { CARD_LABEL_CLASS } from "@/components/forms/card-style";
import { SearchBox } from "@/components/search-box";
import { useDatabase } from "@/lib/database";
import type { CategoryPeriodFormOutput, CategoryPeriodFormValues } from "../schema";

interface CategoryOptionRow {
  id: string;
  name: string;
  type: "income" | "expense";
  parent_name: string | null;
}

// Daftar datar lintas tipe dengan centang; kolom cari muncul kalau daftarnya panjang.
const SEARCHABLE_MIN_OPTIONS = 8;

export function CategoryMultiSelectField() {
  const form = useFormContext<CategoryPeriodFormValues, unknown, CategoryPeriodFormOutput>();
  const db = useDatabase();
  const [categories, setCategories] = useState<CategoryOptionRow[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      const rows = await db.getAllAsync<CategoryOptionRow>(
        `SELECT c.id, c.name, c.type, parent.name as parent_name
         FROM categories c
         LEFT JOIN categories parent ON parent.id = c.parent_id
         WHERE c.is_active = 1
         ORDER BY c.type ASC, parent.name ASC, c.name ASC`
      );
      if (!cancelled) setCategories(rows);
    }

    loadCategories();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const query = search.trim().toLowerCase();
  const visible = categories.filter((category) =>
    `${category.parent_name ?? ""} ${category.name}`.toLowerCase().includes(query)
  );

  return (
    <Controller
      control={form.control}
      name="category_ids"
      render={({ field, fieldState }) => (
        <View className="gap-1.5">
          <Text className={CARD_LABEL_CLASS}>Kategori · {field.value.length} dipilih</Text>
          {categories.length > SEARCHABLE_MIN_OPTIONS && (
            <SearchBox value={search} onChangeText={setSearch} label="Cari kategori" />
          )}
          <View className="rounded-[22px] bg-white px-3 py-1">
            {visible.length === 0 && <Text className="py-3 text-[13px] text-neutral-600">Tidak ada kategori.</Text>}
            {visible.map((category) => {
              const checked = field.value.includes(category.id);
              const Icon = category.type === "income" ? TrendingUp : TrendingDown;
              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  accessibilityLabel={category.name}
                  className="min-h-12 flex-row items-center gap-3"
                  onPress={() =>
                    field.onChange(
                      checked ? field.value.filter((id) => id !== category.id) : [...field.value, category.id]
                    )
                  }
                >
                  <View
                    className="size-8 items-center justify-center rounded-[10px]"
                    style={{ backgroundColor: category.type === "income" ? "#22B88F" : "#FF7A59" }}
                  >
                    <Icon size={16} color="#FFFFFF" />
                  </View>
                  <Text className="flex-1 text-[13px] font-semibold text-neutral-900" numberOfLines={1}>
                    {category.parent_name ? `${category.parent_name} • ${category.name}` : category.name}
                  </Text>
                  <View
                    className={`size-5 items-center justify-center rounded-md border-2 ${checked ? "border-navy bg-navy" : "border-neutral-300"}`}
                  >
                    {checked && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {fieldState.error && <Text className="text-xs text-red-700">{fieldState.error.message}</Text>}
        </View>
      )}
    />
  );
}

import { Pressable, Text, TextInput, View } from "react-native";
import { Search } from "lucide-react-native";
import {
  CategoryFilterState,
  CategoryStatusFilter,
  CategoryTypeFilter,
} from "../utils/filter-categories";

const TYPE_OPTIONS: { value: CategoryTypeFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "income", label: "Pemasukan" },
  { value: "expense", label: "Pengeluaran" },
];

const STATUS_OPTIONS: { value: CategoryStatusFilter; label: string }[] = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
];

function ChipGroup<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            onPress={() => onChange(option.value)}
            className={`h-9 justify-center rounded-full px-3.5 ${isActive ? "bg-navy" : "bg-white"}`}
          >
            <Text className={`text-xs font-bold ${isActive ? "text-white" : "text-neutral-900"}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CategoryFilterBar({
  filter,
  onChange,
}: {
  filter: CategoryFilterState;
  onChange: (filter: CategoryFilterState) => void;
}) {
  return (
    <View className="gap-3.5 pb-1.5">
      <View className="h-[46px] flex-row items-center gap-2 rounded-2xl bg-white px-3.5">
        <Search size={18} color="#77758F" />
        <TextInput
          accessibilityLabel="Cari kategori"
          value={filter.search}
          onChangeText={(search) => onChange({ ...filter, search })}
          placeholder="Cari kategori…"
          placeholderTextColor="#77758F"
          className="flex-1 py-0 text-sm text-neutral-900"
        />
      </View>
      <ChipGroup value={filter.type} options={TYPE_OPTIONS} onChange={(type) => onChange({ ...filter, type })} />
      <ChipGroup
        value={filter.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ ...filter, status })}
      />
    </View>
  );
}

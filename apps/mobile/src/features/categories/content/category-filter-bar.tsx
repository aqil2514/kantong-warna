import { View } from "react-native";
import { ChipGroup } from "@/components/chip-group";
import { SearchBox } from "@/components/search-box";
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

export function CategoryFilterBar({
  filter,
  onChange,
}: {
  filter: CategoryFilterState;
  onChange: (filter: CategoryFilterState) => void;
}) {
  return (
    <View className="gap-3.5 pb-1.5">
      <SearchBox
        label="Cari kategori"
        value={filter.search}
        onChangeText={(search) => onChange({ ...filter, search })}
      />
      <ChipGroup value={filter.type} options={TYPE_OPTIONS} onChange={(type) => onChange({ ...filter, type })} />
      <ChipGroup
        value={filter.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ ...filter, status })}
      />
    </View>
  );
}

import { useState } from "react";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChipGroup } from "@/components/chip-group";
import type { DebtListRow } from "@/shared/debts";
import { DebtListItem } from "./debt-list-item";

type TypeFilter = "all" | DebtListRow["type"];

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "receivable", label: "Piutang" },
  { value: "payable", label: "Utang" },
];

export function DebtList({
  debts,
  isLoading,
  onPay,
  onWriteOff,
}: {
  debts: DebtListRow[];
  isLoading: boolean;
  onPay: (debt: DebtListRow) => void;
  onWriteOff: (debt: DebtListRow) => void;
}) {
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<TypeFilter>("all");
  const visibleDebts = type === "all" ? debts : debts.filter((debt) => debt.type === type);

  return (
    <FlatList
      data={visibleDebts}
      keyExtractor={(item) => item.id}
      // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={
        <View className="pb-1.5">
          <ChipGroup value={type} options={TYPE_OPTIONS} onChange={setType} />
        </View>
      }
      ListEmptyComponent={
        isLoading ? undefined : (
          <Text className="py-10 text-center text-neutral-500">
            {type === "all" ? "Belum ada piutang/utang tercatat." : `Belum ada ${type === "receivable" ? "piutang" : "utang"} tercatat.`}
          </Text>
        )
      }
      renderItem={({ item }) => <DebtListItem debt={item} onPay={onPay} onWriteOff={onWriteOff} />}
    />
  );
}

import { Pressable, Text, View } from "react-native";
import type { BudgetUsage } from "@/shared/budgets/budget-store";
import { budgetColor, formatShort, remainingLabel, usedPercent } from "@/shared/budgets/budget-view";
import { BudgetTile } from "./budget-tile";

export function BudgetCard({
  item,
  categoryNames,
  onPress,
}: {
  item: BudgetUsage;
  categoryNames: string[];
  onPress: () => void;
}) {
  const { budget, limit, spent, remaining } = item;
  const over = remaining < 0;
  const caption =
    categoryNames.length === 0 ? "diisi manual" : categoryNames.length === 1 ? categoryNames[0] : `${categoryNames.length} kategori bawaan`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ubah anggaran ${budget.name}`}
      onPress={onPress}
      className="gap-2.5 rounded-[22px] bg-white p-3.5"
    >
      <View className="flex-row items-center gap-3">
        <BudgetTile id={budget.id} name={budget.name} />
        <View className="flex-1">
          <Text className="text-sm font-extrabold text-neutral-900" numberOfLines={1}>
            {budget.name}
          </Text>
          <Text className="text-[11px] text-neutral-600" numberOfLines={1}>
            {caption}
          </Text>
        </View>
        <View className="items-end">
          <Text className={`text-sm font-extrabold ${over ? "text-red-700" : "text-neutral-900"}`}>
            {remainingLabel(remaining)}
          </Text>
          <Text className="text-[11px] text-neutral-600">dari {formatShort(limit)}</Text>
        </View>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-neutral-200">
        <View
          className="h-full rounded-full"
          style={{ width: `${Math.min(usedPercent(spent, limit), 100)}%`, backgroundColor: over ? "#E5533D" : budgetColor(budget.id) }}
        />
      </View>
    </Pressable>
  );
}

import { Text, View } from "react-native";
import { budgetColor, budgetGlyph } from "@/shared/budgets/budget-view";

export function BudgetTile({ id, name, small }: { id: string; name: string; small?: boolean }) {
  return (
    <View
      className={`items-center justify-center rounded-2xl ${small ? "size-9" : "size-11"}`}
      style={{ backgroundColor: budgetColor(id) }}
    >
      <Text className="text-base font-extrabold text-white">{budgetGlyph(name)}</Text>
    </View>
  );
}

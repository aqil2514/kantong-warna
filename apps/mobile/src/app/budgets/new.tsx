import { useLocalSearchParams } from "expo-router";
import { BudgetFormScreen } from "@/features/budgets/budget-form-screen";

export default function NewBudgetPage() {
  const { month } = useLocalSearchParams<{ month?: string }>();
  return <BudgetFormScreen month={month} />;
}

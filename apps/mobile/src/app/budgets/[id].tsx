import { useLocalSearchParams } from "expo-router";
import { BudgetFormScreen } from "@/features/budgets/budget-form-screen";

export default function EditBudgetPage() {
  const { id, month } = useLocalSearchParams<{ id: string; month?: string }>();
  return <BudgetFormScreen id={id} month={month} />;
}

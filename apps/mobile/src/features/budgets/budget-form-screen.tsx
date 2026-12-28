import { useCallback } from "react";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { useDatabase } from "@/lib/database";
import { loadBudgets, type Budget } from "@/shared/budgets/budget-store";
import { currentMonth } from "@/shared/budgets/budget-view";
import { BudgetForm } from "./budget-form";
import { useBudgetData } from "./use-budget-data";

const NO_BUDGETS: Budget[] = [];

/** Layar buat (tanpa `id`) atau ubah anggaran. Form baru dipasang setelah datanya ada. */
export function BudgetFormScreen({ id, month = currentMonth() }: { id?: string; month?: string }) {
  const db = useDatabase();
  const fetcher = useCallback(() => loadBudgets(db), [db]);
  const budgets = useReportQuery("budget-list", fetcher, NO_BUDGETS);
  const data = useBudgetData(month);
  const budget = budgets.data.find((item) => item.id === id);
  const title = id ? "Ubah anggaran" : "Buat anggaran";

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {budgets.isLoading || data.isLoading || (id && !budget) ? (
        <View className="flex-1 bg-neutral-50">
          <ScreenHeader title={title} />
          {!budgets.isLoading && id && !budget && (
            <Text className="px-5 text-sm text-neutral-600">Anggaran ini sudah tidak ada.</Text>
          )}
        </View>
      ) : (
        <BudgetForm budgets={budgets.data} budget={budget} categories={data.data.categories} month={month} />
      )}
    </>
  );
}

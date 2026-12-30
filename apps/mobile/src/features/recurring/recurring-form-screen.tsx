import { useCallback } from "react";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { useBudgetData, type BudgetData } from "@/features/budgets/use-budget-data";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { useDatabase } from "@/lib/database";
import { currentMonth } from "@/shared/budgets/budget-view";
import type { RecurringRule } from "@/shared/recurring/recurring-rules";
import { loadRule } from "@/shared/recurring/recurring-store";

import { RecurringForm } from "./recurring-form";
import { useRecurringData } from "./use-recurring-data";

/** Layar tambah (tanpa `id`) atau ubah jadwal. Form baru dipasang setelah datanya ada. */
export function RecurringFormScreen({ id }: { id?: string }) {
  const db = useDatabase();
  const fetcher = useCallback(async (): Promise<RecurringRule | null> => (id ? loadRule(db, id) : null), [db, id]);
  const rule = useReportQuery(`recurring-rule|${id ?? "new"}`, fetcher, null);
  const recurring = useRecurringData();
  const budgets = useBudgetData(currentMonth());
  const title = id ? "Ubah jadwal" : "Tambah jadwal";
  const loading = rule.isLoading || recurring.isLoading || budgets.isLoading;
  const missing = !loading && Boolean(id) && !rule.data;
  const data: BudgetData = budgets.data;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {loading || missing ? (
        <View className="flex-1 bg-neutral-50">
          <ScreenHeader title={title} />
          {missing && <Text className="px-5 text-sm text-neutral-600">Jadwal ini sudah tidak ada.</Text>}
        </View>
      ) : (
        <RecurringForm rule={rule.data ?? undefined} accounts={recurring.data.accounts} budgetData={data} />
      )}
    </>
  );
}

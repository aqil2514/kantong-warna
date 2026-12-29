import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/screen-header";
import { BudgetPickerSheet, type BudgetPickerSheetRef } from "@/features/budgets/budget-picker-sheet";
import { useBudgetData } from "@/features/budgets/use-budget-data";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { useDatabase } from "@/lib/database";
import { formatCurrency } from "@/lib/utils";
import { assignBudget, loadUnassigned, type BudgetTransaction } from "@/shared/budgets/budget-store";
import { currentMonth, monthLabel, remainingLabel } from "@/shared/budgets/budget-view";

const NONE: BudgetTransaction[] = [];

export default function UnassignedPage() {
  const params = useLocalSearchParams<{ month?: string }>();
  const month = params.month ?? currentMonth();
  const db = useDatabase();
  const insets = useSafeAreaInsets();
  // Naik setiap ada yang diisi, supaya daftar dan sisa anggaran dimuat ulang.
  const [version, setVersion] = useState(0);
  const fetcher = useCallback(() => loadUnassigned(db, month), [db, month]);
  const { data: rows, isLoading } = useReportQuery(`unassigned|${month}|${version}`, fetcher, NONE);
  const { data } = useBudgetData(month, version);
  const sheet = useRef<BudgetPickerSheetRef>(null);
  const [target, setTarget] = useState<string | null>(null);

  async function choose(budgetId: string | null) {
    if (!target || !budgetId) return;
    await assignBudget(db, target, budgetId);
    setVersion((current) => current + 1);
  }

  return (
    <View className="flex-1 bg-neutral-50">
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Belum masuk anggaran" />
      <ScrollView contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        <Text className="text-xs text-neutral-600">{monthLabel(month)}. Ketuk transaksi untuk memilih anggarannya.</Text>
        {!isLoading && rows.length === 0 && (
          <Text className="text-sm text-neutral-600">Semua pengeluaran bulan ini sudah masuk anggaran.</Text>
        )}
        {rows.map((row) => (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            onPress={() => {
              setTarget(row.id);
              sheet.current?.present();
            }}
            className="flex-row items-center gap-3 rounded-[20px] bg-white px-3.5 py-3"
          >
            <View className="flex-1">
              <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
                {row.note}
              </Text>
              <Text className="text-[11px] text-neutral-600">
                {row.date.slice(8, 10)}/{row.date.slice(5, 7)}
                {row.category ? ` · ${row.category}` : ""}
              </Text>
            </View>
            <Text className="text-sm font-extrabold text-neutral-900">{formatCurrency(row.amount)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <BudgetPickerSheet
        ref={sheet}
        options={data.overview.items.map((item) => ({
          id: item.budget.id,
          name: item.budget.name,
          caption: remainingLabel(item.remaining),
        }))}
        value={null}
        onSelect={choose}
      />
    </View>
  );
}

import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Stack, useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MonthNavigator } from "@/components/month-navigator";
import { ScreenHeader } from "@/components/screen-header";
import { BudgetCard } from "@/features/budgets/budget-card";
import { useBudgetData } from "@/features/budgets/use-budget-data";
import { formatCurrency } from "@/lib/utils";
import type { BudgetUsage } from "@/shared/budgets/budget-store";
import { currentMonth, formatShort, summarizeMonthly } from "@/shared/budgets/budget-view";

export default function BudgetsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(currentMonth);
  const { data, isLoading } = useBudgetData(month);
  const { items, unassigned } = data.overview;
  const monthly = items.filter((item) => item.budget.kind === "monthly");
  const once = items.filter((item) => item.budget.kind === "once");
  const summary = summarizeMonthly(items);

  const card = (item: BudgetUsage) => (
    <BudgetCard
      key={item.budget.id}
      item={item}
      categoryNames={item.budget.categoryIds.flatMap(
        (id) => data.categories.find((category) => category.id === id)?.name ?? []
      )}
      onPress={() => router.push(`/budgets/${item.budget.id}?month=${month}` as Href)}
    />
  );

  return (
    <View className="flex-1 bg-neutral-50">
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Anggaran" addLabel="Buat anggaran" onAdd={() => router.push(`/budgets/new?month=${month}` as Href)} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        <View className="flex-row justify-center">
          <MonthNavigator month={month} onChange={(next) => setMonth(next ?? currentMonth())} allowAllTime={false} />
        </View>

        {!isLoading && items.length === 0 && (
          <View className="items-center gap-1 rounded-[22px] bg-white px-5 py-8">
            <Text className="text-sm font-extrabold text-neutral-900">Belum ada anggaran</Text>
            <Text className="text-center text-xs text-neutral-600">
              Ketuk tombol tambah, lalu pilih kategori bawaannya supaya pengeluaran terisi otomatis.
            </Text>
          </View>
        )}

        {items.length > 0 && (summary.count > 0 || unassigned.count > 0) && (
          <View className="gap-2 rounded-[24px] bg-navy px-5 py-4">
            {summary.count > 0 && (
              <>
                <Text className="text-xs text-white">
                  {summary.remaining < 0 ? "Anggaran bulanan lewat" : "Sisa anggaran bulanan"}
                </Text>
                <Text className="text-[28px] font-extrabold text-white">{formatCurrency(Math.abs(summary.remaining))}</Text>
                <View className="h-2.5 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.15)" }}>
                  <View
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(summary.percent, 100)}%`, backgroundColor: summary.remaining < 0 ? "#FF8A75" : "#A996FF" }}
                  />
                </View>
                <Text className="text-xs text-white">
                  Terpakai {formatShort(summary.spent)} dari {formatShort(summary.limit)}
                </Text>
              </>
            )}
            {unassigned.count > 0 && (
              <Pressable accessibilityRole="button" onPress={() => router.push(`/budgets/unassigned?month=${month}` as Href)}>
                <Text className="text-xs font-bold text-white">
                  Belum masuk anggaran {formatShort(unassigned.total)} · isi
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {monthly.map(card)}
        {once.length > 0 && <Text className="pt-2 text-[15px] font-extrabold text-neutral-900">Sekali pakai</Text>}
        {once.map(card)}
      </ScrollView>
    </View>
  );
}

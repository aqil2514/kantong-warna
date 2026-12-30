import { Pressable, ScrollView, Text, View } from "react-native";
import { Stack, useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/screen-header";
import { BudgetTile } from "@/features/budgets/budget-tile";
import { DueCard } from "@/features/recurring/due-card";
import { AMOUNT_CLASS, signedAmount, useRecurringData } from "@/features/recurring/use-recurring-data";
import { formatCurrency } from "@/lib/utils";
import {
  describeFrequency,
  isFinished,
  localDate,
  shortDate,
  sortByNext,
  summarizeMonth,
  type RecurringRule,
} from "@/shared/recurring/recurring-rules";

function status(rule: RecurringRule, today: string): string {
  if (isFinished(rule)) return "selesai";
  if (!rule.active) return "dijeda";
  return shortDate(rule.nextDate, today);
}

export default function RecurringPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, isLoading } = useRecurringData();
  const today = localDate();
  const summary = summarizeMonth(data.rules, today.slice(0, 7));

  return (
    <View className="flex-1 bg-neutral-50">
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Berulang" addLabel="Tambah jadwal" onAdd={() => router.push("/recurring/new" as Href)} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        {!isLoading && data.rules.length === 0 && (
          <View className="items-center gap-1 rounded-[22px] bg-white px-5 py-8">
            <Text className="text-sm font-extrabold text-neutral-900">Belum ada jadwal</Text>
            <Text className="text-center text-xs text-neutral-600">
              Tambahkan gaji, listrik, atau langganan sekali saja. Saat jatuh tempo tinggal dicatat.
            </Text>
          </View>
        )}

        {data.rules.length > 0 && (
          <View className="rounded-[24px] bg-navy px-5 py-4">
            <Text className="text-xs text-white">Sisa setelah semua yang tetap</Text>
            <Text className="text-[28px] font-extrabold text-white">{formatCurrency(summary.income - summary.expense)}</Text>
            <Text className="text-xs text-white">
              Bulan ini: masuk {formatCurrency(summary.income)}, keluar {formatCurrency(summary.expense)}
            </Text>
          </View>
        )}

        <DueCard showAll={false} />

        {data.rules.length > 0 && (
          <View className="rounded-[22px] bg-white px-3.5 py-1">
            {sortByNext(data.rules).map((rule) => (
              <Pressable
                key={rule.id}
                accessibilityRole="button"
                onPress={() => router.push(`/recurring/${rule.id}` as Href)}
                className={`flex-row items-center gap-3 py-2.5 ${!rule.active || isFinished(rule) ? "opacity-60" : ""}`}
              >
                <BudgetTile id={rule.id} name={rule.note} />
                <View className="flex-1">
                  <Text className="text-sm font-extrabold text-neutral-900" numberOfLines={1}>
                    {rule.note}
                  </Text>
                  <Text className="text-[11px] text-neutral-600" numberOfLines={1}>
                    {describeFrequency(rule)} · {status(rule, today)}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className={`text-sm font-extrabold ${AMOUNT_CLASS[rule.type]}`}>
                    {signedAmount(rule.type, rule.amount)}
                  </Text>
                  <Text className="text-[10px] text-neutral-600">{rule.mode === "auto" ? "otomatis" : "tanya dulu"}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

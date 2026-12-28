import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/screen-header";
import { useDatabase } from "@/lib/database";
import { formatCurrency } from "@/lib/utils";
import { useContactDebts } from "@/features/debts/content/use-contact-debts";
import { DebtCard } from "@/features/debts/content/debt-card";
import { formatDebtDate } from "@/features/debts/format-debt-date";
import type { ContactDebtRow } from "@/shared/debts";

function summarize(debts: ContactDebtRow[], type: "receivable" | "payable") {
  const filtered = debts.filter((debt) => debt.type === type);
  return {
    total: filtered.reduce((sum, debt) => sum + debt.amount, 0),
    remaining: filtered.reduce((sum, debt) => sum + debt.remaining, 0),
    count: filtered.length,
  };
}

function SummaryBlock({
  label,
  total,
  remaining,
  count,
  tone,
}: {
  label: string;
  total: number;
  remaining: number;
  count: number;
  tone: "receivable" | "payable";
}) {
  const toneClass = tone === "receivable" ? "text-emerald-700" : "text-red-700";

  return (
    <View className="flex-1 rounded-[20px] bg-white px-3.5 py-3">
      <Text className="text-[11px] text-neutral-600">
        {label} ({count})
      </Text>
      <Text className={`text-lg font-extrabold ${toneClass}`} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(total)}
      </Text>
      <Text className="text-[11px] text-neutral-600">Sisa {formatCurrency(remaining)}</Text>
    </View>
  );
}

export default function ContactDebtDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const insets = useSafeAreaInsets();
  const [contactName, setContactName] = useState<string | null>(null);
  const { debts, isLoading } = useContactDebts(id);

  useEffect(() => {
    db.getFirstAsync<{ name: string }>("SELECT name FROM contacts WHERE id = ?", [id]).then((row) => {
      setContactName(row?.name ?? null);
    });
  }, [db, id]);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title={contactName ?? "Detail kontak"} />
        <ScrollView
          className="flex-1"
          // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
          contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
        >
          {isLoading || !debts ? (
            <Text className="text-neutral-500">Memuat...</Text>
          ) : (
            <>
              <View className="flex-row gap-2">
                <SummaryBlock label="Piutang" tone="receivable" {...summarize(debts, "receivable")} />
                <SummaryBlock label="Utang" tone="payable" {...summarize(debts, "payable")} />
              </View>

              {debts.length === 0 ? (
                <Text className="text-neutral-500">Belum ada riwayat piutang/utang.</Text>
              ) : (
                <View className="gap-2">
                  {debts.map((debt) => (
                    <DebtCard
                      key={debt.id}
                      debtId={debt.id}
                      type={debt.type}
                      status={debt.status}
                      title={formatDebtDate(debt.date)}
                      subtitle={debt.account_name ?? "—"}
                      amount={debt.amount}
                      remaining={debt.remaining}
                    />
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </>
  );
}

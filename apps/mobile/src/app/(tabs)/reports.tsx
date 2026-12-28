import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { MonthNavigator } from "@/components/month-navigator";
import { PageHeader } from "@/components/page-header";
import { AccountTypeSection } from "@/features/reports/account-type";
import { BalanceTrendSection } from "@/features/reports/balance-trend";
import { CashflowSection } from "@/features/reports/cashflow";
import { CategoryPeriodSection } from "@/features/reports/category-period";
import { currentMonth } from "@/lib/utils";

type ReportTab = "cashflow" | "account-type" | "balance-trend" | "category-period";

const REPORT_TABS: { key: ReportTab; label: string }[] = [
  { key: "cashflow", label: "Cashflow" },
  { key: "account-type", label: "Tipe akun" },
  { key: "balance-trend", label: "Tren" },
  { key: "category-period", label: "Periode" },
];

export default function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>("cashflow");
  const [month, setMonth] = useState(currentMonth);

  // Hanya Cashflow yang terikat bulan (navigator di header); tab lain memakai
  // saldo saat ini atau rentang sendiri.
  return (
    <View className="flex-1 bg-neutral-50">
      <PageHeader
        title={
          tab === "cashflow" ? (
            <MonthNavigator
              month={month}
              allowAllTime={false}
              variant="spread"
              onChange={(next) => next && setMonth(next)}
            />
          ) : (
            "Laporan"
          )
        }
      />
      <View className="flex-row gap-1.5 px-5">
        {REPORT_TABS.map((item) => {
          const isActive = item.key === tab;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => setTab(item.key)}
              className={`h-10 flex-1 items-center justify-center rounded-full ${isActive ? "bg-navy" : "bg-white"}`}
            >
              <Text className={`text-xs font-bold ${isActive ? "text-white" : "text-neutral-900"}`}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView className="flex-1" contentContainerClassName="p-4 pb-8">
        {tab === "cashflow" && <CashflowSection month={month} />}
        {tab === "account-type" && <AccountTypeSection />}
        {tab === "balance-trend" && <BalanceTrendSection />}
        {tab === "category-period" && <CategoryPeriodSection />}
      </ScrollView>
    </View>
  );
}

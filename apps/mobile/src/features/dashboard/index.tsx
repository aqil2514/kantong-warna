import { ScrollView, View } from "react-native";
import { AccountPockets } from "./account-pockets";
import { ExpenseEnvelopes } from "./expense-envelopes";
import { MonthHero } from "./month-hero";
import { OweSummary } from "./owe-summary";
import { RecentTransactions } from "./recent-transactions";
import { TotalBalance } from "./total-balance";
import { TrendCard } from "./trend-card";

// Beranda tema Kantong Warna, isinya sama dengan desktop: kartu selisih bulan ini, total saldo,
// deretan kantong (akun kas/bank), ringkasan piutang/utang/titipan, amplop pengeluaran per
// kategori, tren arus kas, dan transaksi terbaru.
export function DashboardContent() {
  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="gap-5 px-4 pb-8 pt-1">
        <MonthHero />
        <TotalBalance />
        <AccountPockets />
        <OweSummary />
        <ExpenseEnvelopes />
        <TrendCard />
        <RecentTransactions />
      </ScrollView>
    </View>
  );
}

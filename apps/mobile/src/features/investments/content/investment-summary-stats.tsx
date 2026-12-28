import { Text, View } from "react-native";
import { formatCurrency } from "@/lib/utils";
import type { InvestmentAccountSummary } from "@/shared/investments";
import { computePl, formatPercent, formatSignedCurrency } from "./pl";
import { StatTile } from "./stat-tile";

export function InvestmentSummaryStats({ accounts }: { accounts: InvestmentAccountSummary[] }) {
  const totalModal = accounts.reduce((sum, account) => sum + account.balance, 0);
  const totalMarketValue = accounts.reduce((sum, account) => sum + account.currentMarketValue, 0);
  const { pl, percent } = computePl(totalMarketValue, totalModal);

  return (
    <>
      <View className="rounded-[26px] bg-navy px-[18px] py-4">
        <Text className="text-xs text-white/70">Total nilai pasar</Text>
        <Text className="text-3xl font-extrabold text-white">{formatCurrency(totalMarketValue)}</Text>
        <Text className={`text-[13px] font-bold ${pl < 0 ? "text-red-200" : "text-emerald-100"}`}>
          {formatSignedCurrency(pl)} ({formatPercent(percent)}) belum direalisasi
        </Text>
      </View>
      <View className="flex-row gap-2">
        <StatTile label="Total modal" value={formatCurrency(totalModal)} />
        <StatTile label="Jumlah akun" value={String(accounts.length)} />
      </View>
    </>
  );
}

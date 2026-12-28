import { Text, View } from "react-native";
import { computePl, formatPercent, formatSignedCurrency } from "@/features/investments/content/pl";
import { StatTile } from "@/features/investments/content/stat-tile";
import { formatCurrency } from "@/lib/utils";
import type { ForexAccountSummary } from "@/shared/forex/forex-queries";

export function ForexSummaryStats({ accounts }: { accounts: ForexAccountSummary[] }) {
  const totalModal = accounts.reduce((sum, account) => sum + account.balance, 0);
  const totalValue = accounts.reduce((sum, account) => sum + account.currentValue, 0);
  const { pl, percent } = computePl(totalValue, totalModal);

  return (
    <>
      <View className="rounded-[26px] bg-navy px-[18px] py-4">
        <Text className="text-xs text-white/70">Total nilai terkini</Text>
        <Text className="text-3xl font-extrabold text-white">{formatCurrency(totalValue)}</Text>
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

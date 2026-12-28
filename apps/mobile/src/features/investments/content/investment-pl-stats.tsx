import { Text, View } from "react-native";
import { PillButton } from "@/components/pill-button";
import { formatCurrency, formatCurrencyPrecise } from "@/lib/utils";
import type { InvestmentAccountSummary } from "@/shared/investments";
import { computePl, formatAgo, formatPercent, formatSignedCurrency } from "./pl";
import { StatTile } from "./stat-tile";

export function InvestmentPlStats({
  account,
  averageCost,
  onPressUpdateMarketValue,
}: {
  account: InvestmentAccountSummary;
  averageCost: number | null;
  onPressUpdateMarketValue: () => void;
}) {
  const { pl, percent } = computePl(account.currentMarketValue, account.balance);

  return (
    <>
      <View className="rounded-[26px] bg-navy px-[18px] py-4">
        <Text className="text-xs text-white/70">Nilai pasar · modal {formatCurrency(account.balance)}</Text>
        <Text className="text-3xl font-extrabold text-white">{formatCurrency(account.currentMarketValue)}</Text>
        <Text className={`text-[13px] font-bold ${pl < 0 ? "text-red-200" : "text-emerald-100"}`}>
          {formatSignedCurrency(pl)} ({formatPercent(percent)})
        </Text>
        <View className="mt-2.5">
          <PillButton label="Perbarui nilai pasar" variant="light" onPress={onPressUpdateMarketValue} />
        </View>
      </View>
      <View className="flex-row gap-2">
        <StatTile
          label={`Rata-rata beli / ${account.unitLabel || "unit"}`}
          value={averageCost != null ? formatCurrencyPrecise(averageCost) : "—"}
        />
        <StatTile label="Nilai pasar diperbarui" value={formatAgo(account.marketValueUpdatedAt)} />
      </View>
    </>
  );
}

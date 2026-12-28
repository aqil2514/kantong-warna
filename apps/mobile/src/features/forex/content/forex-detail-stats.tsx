import { Text, View } from "react-native";
import { PillButton } from "@/components/pill-button";
import { computePl, formatAgo, formatPercent, formatSignedCurrency, formatUnit } from "@/features/investments/content/pl";
import { StatTile } from "@/features/investments/content/stat-tile";
import { formatCurrency, formatCurrencyPrecise } from "@/lib/utils";
import type { ForexAccountSummary } from "@/shared/forex/forex-queries";

export function ForexDetailStats({
  account,
  totalRealizedPl,
  onPressUpdateRate,
}: {
  account: ForexAccountSummary;
  totalRealizedPl: number;
  onPressUpdateRate: () => void;
}) {
  const { pl, percent } = computePl(account.currentValue, account.balance);

  return (
    <>
      <View className="rounded-[26px] bg-navy px-[18px] py-4">
        <Text className="text-xs text-white/70">
          Nilai terkini · {formatUnit(account.remainingUnit)} {account.currency} ×{" "}
          {formatCurrencyPrecise(account.currentRate)}
        </Text>
        <Text className="text-3xl font-extrabold text-white">{formatCurrency(account.currentValue)}</Text>
        <Text className={`text-[13px] font-bold ${pl < 0 ? "text-red-200" : "text-emerald-100"}`}>
          {formatSignedCurrency(pl)} ({formatPercent(percent)})
        </Text>
        <View className="mt-2.5">
          <PillButton label="Perbarui kurs" variant="light" onPress={onPressUpdateRate} />
        </View>
      </View>
      <View className="flex-row gap-2">
        <StatTile label="Modal" value={formatCurrency(account.balance)} />
        <StatTile
          label={`Rata-rata beli / ${account.currency || "unit"}`}
          value={account.averageCost > 0 ? formatCurrencyPrecise(account.averageCost) : "—"}
        />
      </View>
      <View className="flex-row gap-2">
        <StatTile
          label="Untung rugi terealisasi"
          value={formatSignedCurrency(totalRealizedPl)}
          toneClass={totalRealizedPl >= 0 ? "text-green-700" : "text-red-700"}
        />
        <StatTile label="Kurs diperbarui" value={formatAgo(account.rateUpdatedAt)} />
      </View>
    </>
  );
}

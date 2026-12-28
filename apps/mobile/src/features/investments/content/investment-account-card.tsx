import { Pressable, Text, View } from "react-native";
import { ChevronRight, TrendingUp } from "lucide-react-native";
import { formatCurrency } from "@/lib/utils";
import type { InvestmentAccountSummary } from "@/shared/investments";
import { computePl, formatPercent, formatSignedCurrency } from "./pl";

export function InvestmentAccountCard({
  account,
  onPress,
}: {
  account: InvestmentAccountSummary;
  onPress: () => void;
}) {
  const { pl, percent, toneClass } = computePl(account.currentMarketValue, account.balance);
  const subtitle = [`Modal ${formatCurrency(account.balance)}`, account.groupName, !account.isActive && "Nonaktif"]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable accessibilityRole="button" className="gap-2.5 rounded-[22px] bg-white p-3.5" onPress={onPress}>
      <View className="flex-row items-center gap-2.5">
        <View className="size-10 items-center justify-center rounded-[14px] bg-[#5b6abf]">
          <TrendingUp size={20} color="#FFFFFF" />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-extrabold text-neutral-900" numberOfLines={1}>
            {account.name}
          </Text>
          <Text className="text-xs text-neutral-600" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <ChevronRight size={16} color="#5F5D79" />
      </View>

      <View className="flex-row items-end justify-between border-t border-neutral-100 pt-2">
        <View>
          <Text className="text-[11px] text-neutral-600">Nilai pasar</Text>
          <Text className="text-[17px] font-extrabold text-neutral-900">{formatCurrency(account.currentMarketValue)}</Text>
        </View>
        <Text className={`text-[13px] font-extrabold ${toneClass}`}>
          {formatSignedCurrency(pl)} ({formatPercent(percent)})
        </Text>
      </View>
    </Pressable>
  );
}

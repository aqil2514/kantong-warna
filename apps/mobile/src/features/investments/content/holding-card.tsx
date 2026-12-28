import { Text, View } from "react-native";
import { formatCurrencyPrecise } from "@/lib/utils";
import { formatUnit } from "./pl";

type HoldingCardProps = {
  accountName: string;
  action: "dijual" | "dihapus";
  remainingUnit: number;
  unitLabel: string;
  averageCost: number;
};

export function HoldingCard({ accountName, action, remainingUnit, unitLabel, averageCost }: HoldingCardProps) {
  return (
    <View className="rounded-[22px] bg-navy px-4 py-3.5">
      <Text className="text-xs text-white/70">{accountName}</Text>
      <Text className="mt-0.5 text-sm font-bold leading-5 text-white">
        {`Bisa ${action} ${formatUnit(remainingUnit)} ${unitLabel || "unit"} · rata-rata beli ${formatCurrencyPrecise(averageCost)}`}
      </Text>
    </View>
  );
}

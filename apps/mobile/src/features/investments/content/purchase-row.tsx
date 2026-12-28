import { Pressable, Text, View } from "react-native";
import { Badge } from "@/components/badge";
import { formatCurrency, formatCurrencyPrecise } from "@/lib/utils";
import type { InvestmentPurchaseRow } from "@/shared/investments";
import { formatDate, formatUnit } from "./pl";
import { StatusBadge } from "./status-badge";

export function PurchaseRow({
  purchase,
  unitLabel,
  onPress,
}: {
  purchase: InvestmentPurchaseRow;
  unitLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center gap-2.5 rounded-[20px] bg-white px-3.5 py-2.5"
      onPress={onPress}
    >
      <View className="flex-1">
        <Text className="text-[13px] font-bold text-neutral-900">
          {formatUnit(purchase.unit)} {unitLabel || "unit"} ×{" "}
          {purchase.pricePerUnit != null ? formatCurrencyPrecise(purchase.pricePerUnit) : "—"}
        </Text>
        <Text className="text-[11px] text-neutral-600">{formatDate(purchase.date)}</Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(purchase.amount)}</Text>
        <View className="flex-row gap-1">
          {purchase.isDirect && <Badge label="Langsung" />}
          <StatusBadge status={purchase.status} />
        </View>
      </View>
    </Pressable>
  );
}

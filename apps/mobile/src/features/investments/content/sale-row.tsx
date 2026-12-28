import { Pressable, Text, View } from "react-native";
import { Badge } from "@/components/badge";
import { PillButton } from "@/components/pill-button";
import { formatCurrency, formatCurrencyPrecise } from "@/lib/utils";
import type { InvestmentSaleRow } from "@/shared/investments";
import { formatDate, formatSignedCurrency, formatUnit } from "./pl";
import { StatusBadge } from "./status-badge";

type SaleRowProps = {
  sale: InvestmentSaleRow;
  unitLabel: string;
  onPress?: () => void;
  onSettle: () => void;
  onDelete: () => void;
};

export function SaleRow({ sale, unitLabel, onPress, onSettle, onDelete }: SaleRowProps) {
  const plToneClass = (sale.realizedPl ?? 0) >= 0 ? "text-green-700" : "text-red-700";

  return (
    <View className="gap-2 rounded-[20px] bg-white px-3.5 py-2.5">
      <Pressable className="flex-row items-center gap-2.5" disabled={!onPress} onPress={onPress}>
        <View className="flex-1">
          <Text className="text-[13px] font-bold text-neutral-900">
            {formatUnit(sale.unit)} {unitLabel || "unit"}
            {!sale.isWriteOff && ` × ${formatCurrencyPrecise(sale.pricePerUnit)}`}
          </Text>
          <Text className="text-[11px] text-neutral-600">
            {formatDate(sale.date)} ·{" "}
            {sale.realizedPl == null ? (
              "P/L belum final"
            ) : (
              <Text className={`text-[11px] font-bold ${plToneClass}`}>{formatSignedCurrency(sale.realizedPl)}</Text>
            )}
          </Text>
        </View>
        <View className="items-end gap-1">
          {!sale.isWriteOff && (
            <Text className="text-[13px] font-extrabold text-neutral-900">
              {formatCurrency(sale.unit * sale.pricePerUnit)}
            </Text>
          )}
          <View className="flex-row gap-1">
            {sale.isWriteOff && <Badge label="Write-off" variant="expense" />}
            <StatusBadge status={sale.status} />
          </View>
        </View>
      </Pressable>
      {sale.status === "pending" && (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <PillButton label="Settle" variant="primary" onPress={onSettle} />
          </View>
          <PillButton label="Hapus" variant="danger" onPress={onDelete} />
        </View>
      )}
    </View>
  );
}

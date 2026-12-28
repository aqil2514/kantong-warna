import { Pressable, Text, View } from "react-native";
import { Badge } from "@/components/badge";
import { formatDate, formatSignedCurrency, formatUnit } from "@/features/investments/content/pl";
import { formatCurrency, formatCurrencyPrecise } from "@/lib/utils";
import type { ForexPurchaseRow, ForexSaleRow } from "@/shared/forex/forex-queries";

const ROW_CLASS = "flex-row items-center gap-2.5 rounded-[20px] bg-white px-3.5 py-2.5";

// Mengetuk baris membuka transaksinya: lihat dan hapus di sana (riwayat valas ikut terhapus bersamanya).
export function ForexPurchaseRowItem({
  purchase,
  currency,
  onPress,
}: {
  purchase: ForexPurchaseRow;
  currency: string;
  onPress?: () => void;
}) {
  return (
    <Pressable className={ROW_CLASS} disabled={!onPress} onPress={onPress}>
      <View className="flex-1">
        <Text className="text-[13px] font-bold text-neutral-900">
          {formatUnit(purchase.unit)} {currency} × {formatCurrencyPrecise(purchase.rate)}
        </Text>
        <Text className="text-[11px] text-neutral-600">{formatDate(purchase.date)}</Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(purchase.amount)}</Text>
        {purchase.isDirect && <Badge label="Langsung" />}
      </View>
    </Pressable>
  );
}

export function ForexSaleRowItem({
  sale,
  currency,
  onPress,
}: {
  sale: ForexSaleRow;
  currency: string;
  onPress?: () => void;
}) {
  const toneClass = sale.realizedPl >= 0 ? "text-green-700" : "text-red-700";

  return (
    <Pressable className={ROW_CLASS} disabled={!onPress} onPress={onPress}>
      <View className="flex-1">
        <Text className="text-[13px] font-bold text-neutral-900">
          {formatUnit(sale.unit)} {currency} × {formatCurrencyPrecise(sale.rate)}
        </Text>
        <Text className="text-[11px] text-neutral-600">
          {formatDate(sale.date)} · rata-rata beli {formatCurrencyPrecise(sale.averageCost)}
        </Text>
      </View>
      <View className="items-end">
        <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(sale.unit * sale.rate)}</Text>
        <Text className={`text-[13px] font-extrabold ${toneClass}`}>{formatSignedCurrency(sale.realizedPl)}</Text>
      </View>
    </Pressable>
  );
}

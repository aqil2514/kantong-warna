import { Text, View } from "react-native";
import { formatRupiahShort } from "@/lib/utils";
import type { FilterConfig } from "@/components/query/filters/filter.interface";
import { useTransactionSummary } from "./use-transaction-summary";

interface TransactionSummaryProps {
  filters?: FilterConfig[];
}

export function TransactionSummary({ filters }: TransactionSummaryProps) {
  const { income, expense, total } = useTransactionSummary({ filters });

  return (
    <View className="flex-row gap-2 px-5 pb-1">
      <SummaryCard label="Masuk" value={formatRupiahShort(income)} tone="text-emerald-700" />
      <SummaryCard label="Keluar" value={formatRupiahShort(expense)} tone="text-red-700" />
      <SummaryCard
        label="Selisih"
        value={`${total > 0 ? "+" : ""}${formatRupiahShort(total)}`}
        tone={total < 0 ? "text-red-700" : "text-neutral-900"}
      />
    </View>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View className="flex-1 rounded-2xl bg-white px-3 py-2.5">
      <Text className="text-[11px] text-neutral-600">{label}</Text>
      <Text className={`text-sm font-extrabold ${tone}`} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

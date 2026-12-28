import { Text, View } from "react-native";
import { Skeleton } from "@/components/skeleton";
import { formatRupiahShort } from "@/lib/utils";
interface IncomeExpenseCardsProps {
  income: number;
  expense: number;
  isLoading: boolean;
}

// Kartu Pemasukan / Pengeluaran / Surplus-Defisit, dipakai Cashflow dan Periode Kategori.
export function IncomeExpenseCards({ income, expense, isLoading }: IncomeExpenseCardsProps) {
  if (isLoading) {
    return (
      <View className="flex-row gap-2">
        {[0, 1, 2].map((i) => (
          <View key={i} className="flex-1 gap-2 rounded-2xl bg-white px-3 py-2.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-full" />
          </View>
        ))}
      </View>
    );
  }

  const net = income - expense;
  const isSurplus = net >= 0;

  return (
    <View className="flex-row gap-2">
      <SummaryCard label="Pemasukan" value={formatRupiahShort(income)} tone="text-emerald-600" />
      <SummaryCard label="Pengeluaran" value={formatRupiahShort(expense)} tone="text-red-600" />
      <SummaryCard
        label={isSurplus ? "Surplus" : "Defisit"}
        value={`${isSurplus ? "+" : ""}${formatRupiahShort(net)}`}
        tone={isSurplus ? "text-emerald-600" : "text-red-600"}
      />
    </View>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View className="flex-1 gap-1 rounded-2xl bg-white px-3 py-2.5">
      <Text className="text-[11px] text-neutral-600">{label}</Text>
      <Text className={`text-sm font-extrabold ${tone}`} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

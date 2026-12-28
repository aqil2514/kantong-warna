import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { Skeleton } from "@/components/skeleton";
import { formatCurrency, formatRupiahShort } from "@/lib/utils";
import { breakdownRowKey, toBreakdownChartData } from "../shared/breakdown-chart-data";
import { BreakdownPie } from "../shared/breakdown-pie";
import type { CashflowBreakdownRow } from "./use-cashflow-breakdown";

// Palet donut desain mobile: warnanya berselang jauh supaya irisan bersebelahan mudah dibedakan.
const COLORS = ["#A98DFF", "#FF7A59", "#3FA9F5", "#22B88F", "#FFBE2E", "#F25C9B", "#8B93C9"];

interface CashflowColumnProps {
  title: string;
  rows: CashflowBreakdownRow[];
  isLoading: boolean;
  onRowPress: (row: CashflowBreakdownRow) => void;
}

export function CashflowColumn({ title, rows, isLoading, onRowPress }: CashflowColumnProps) {
  const { total, rows: chartRows } = toBreakdownChartData(rows, COLORS);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  if (isLoading) {
    return (
      <View className="gap-3 rounded-3xl bg-white p-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm text-neutral-500">{title}</Text>
          <Skeleton className="h-5 w-24" />
        </View>
        <View className="h-[180px] items-center justify-center">
          <Skeleton className="size-[150px] rounded-full" />
        </View>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-5 w-full" />
        ))}
      </View>
    );
  }

  return (
    <View className="gap-1 rounded-3xl bg-white p-3">
      <View className="flex-row items-baseline justify-between px-1">
        <Text className="text-[15px] font-extrabold text-neutral-900">{title}</Text>
        <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(total)}</Text>
      </View>

      {chartRows.length === 0 ? (
        <Text className="px-1 py-2 text-sm text-neutral-500">Belum ada data pada periode ini.</Text>
      ) : (
        <>
          <BreakdownPie
            rows={chartRows}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            center={{ label: title === "Pengeluaran" ? "Keluar" : "Masuk", value: formatRupiahShort(total) }}
          />

          {chartRows.map((row) => {
            const key = breakdownRowKey(row);
            const isSelected = key === selectedKey;

            return (
              <Pressable
                key={key}
                className={`min-h-11 flex-row items-center gap-2.5 border-t border-neutral-100 px-1 ${
                  isSelected ? "bg-neutral-100" : ""
                }`}
                onPress={() => onRowPress(row)}
              >
                <View className="h-6 w-10 items-center justify-center rounded-full" style={{ backgroundColor: row.color }}>
                  <Text className="text-[11px] font-extrabold text-neutral-900">{row.percent.toFixed(0)}%</Text>
                </View>
                <Text className="flex-1 text-[13px] font-semibold text-neutral-900" numberOfLines={1}>
                  {row.label}
                </Text>
                <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(row.total)}</Text>
                <ChevronRight size={14} color="#5F5D79" />
              </Pressable>
            );
          })}
        </>
      )}
    </View>
  );
}

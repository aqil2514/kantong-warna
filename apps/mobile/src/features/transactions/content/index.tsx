import { SectionList, Text, View } from "react-native";
import { TransactionItem } from "./transaction-list-item";
import { formatCurrency } from "@/lib/utils";
import { dayNet, formatDayHeader, groupByDate } from "../utils";
import type { TransactionListItem } from "../types";

interface TransactionListProps {
  transactions: TransactionListItem[];
  isLoading: boolean;
}

export function TransactionList({ transactions, isLoading }: TransactionListProps) {
  const sections = groupByDate(transactions);

  if (!isLoading && transactions.length === 0) {
    return (
      <View className="flex-1 items-center justify-center px-4">
        <Text className="text-neutral-500">Belum ada transaksi.</Text>
      </View>
    );
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
      renderSectionHeader={({ section }) => {
        const net = dayNet(section.data);
        return (
          <View className="flex-row justify-between bg-neutral-50 pb-2 pt-3">
            <Text className="text-[13px] font-bold text-neutral-600">{formatDayHeader(section.title)}</Text>
            <Text className="text-[13px] font-bold text-neutral-600">
              {net > 0 ? "+" : ""}
              {formatCurrency(net)}
            </Text>
          </View>
        );
      }}
      renderItem={({ item }) => <TransactionItem transaction={item} />}
      ItemSeparatorComponent={() => <View className="h-2" />}
      SectionSeparatorComponent={() => <View className="h-1" />}
    />
  );
}

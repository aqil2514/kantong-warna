import { Pressable, Text, View } from "react-native";
import { CalendarDays, List } from "lucide-react-native";
import { MonthNavigator } from "@/components/month-navigator";
import { PageHeader } from "@/components/page-header";
import type { FilterConfig } from "@/components/query/filters/filter.interface";
import type { SortConfig } from "@/components/query/sort/sort.interface";
import { TransactionHeaderFilter } from "./filter";
import { TransactionHeaderSort } from "./sort";

interface TransactionHeaderProps {
  month: string | null;
  onMonthChange: (month: string | null) => void;
  filters: FilterConfig[];
  onFiltersChange: (filters: FilterConfig[]) => void;
  sorts: SortConfig[];
  onSortsChange: (sorts: SortConfig[]) => void;
  isCalendar: boolean;
  onToggleCalendar: () => void;
}

export function TransactionHeader({
  month,
  onMonthChange,
  filters,
  onFiltersChange,
  sorts,
  onSortsChange,
  isCalendar,
  onToggleCalendar,
}: TransactionHeaderProps) {
  const ViewIcon = isCalendar ? List : CalendarDays;
  return (
    <PageHeader
      title={
        <View className="flex-1 items-start">
          <Text className="text-2xl font-extrabold text-neutral-900">Transaksi</Text>
          <MonthNavigator month={month} onChange={onMonthChange} variant="compact" />
        </View>
      }
      actions={
        <View className="flex-row items-center gap-2">
          <TransactionHeaderSort sorts={sorts} onChange={onSortsChange} />
          <TransactionHeaderFilter filters={filters} onApplyFilter={onFiltersChange} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isCalendar ? "Tampilan harian" : "Tampilan kalender"}
            onPress={onToggleCalendar}
            className="size-11 items-center justify-center rounded-2xl bg-white"
          >
            <ViewIcon size={20} color="#24223F" />
          </Pressable>
        </View>
      }
    />
  );
}

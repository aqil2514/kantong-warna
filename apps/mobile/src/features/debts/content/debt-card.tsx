import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { formatCurrency } from "@/lib/utils";
import { DirectionBadge, StatusBadge } from "./debt-badges";
import { PaymentsList } from "./payments-list";

interface DebtCardProps {
  debtId: string;
  type: "receivable" | "payable";
  status: string;
  title: string;
  subtitle: string;
  amount: number;
  // Hanya di detail kontak: baris "Sisa ..." di bawah nominal pokok.
  remaining?: number;
  // Tombol aksi, tampil saat kartu dibuka.
  actions?: ReactNode;
}

// Kartu satu utang/piutang; diketuk untuk melihat cicilannya.
export function DebtCard({ debtId, type, status, title, subtitle, amount, remaining, actions }: DebtCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const Chevron = isExpanded ? ChevronUp : ChevronDown;

  return (
    <View className="rounded-[22px] bg-white px-3.5 py-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={() => setIsExpanded((prev) => !prev)}
        className="flex-row items-center gap-2.5 py-2"
      >
        <Chevron size={16} color="#24223F" />
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Text className="shrink text-sm font-bold text-neutral-900" numberOfLines={1}>
              {title}
            </Text>
            <DirectionBadge type={type} />
          </View>
          <Text className="text-[11px] text-neutral-600" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <View className="items-end gap-[3px]">
          <Text className="text-sm font-extrabold text-neutral-900">{formatCurrency(amount)}</Text>
          {remaining != null && <Text className="text-[11px] text-neutral-600">Sisa {formatCurrency(remaining)}</Text>}
          <StatusBadge status={status} />
        </View>
      </Pressable>
      {isExpanded && (
        <>
          <PaymentsList debtId={debtId} />
          {actions}
        </>
      )}
    </View>
  );
}

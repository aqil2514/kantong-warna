import { descriptionToPlainText, formatCurrency } from "@/lib/utils";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from "lucide-react-native";
import { TransactionListItem } from "../types";

// Kotak icon berwarna per tipe transaksi (tema Kantong Warna).
const TYPE_ICON = {
  income: { icon: ArrowDownLeft, bg: "#22B88F" },
  expense: { icon: ArrowUpRight, bg: "#FF7A59" },
  transfer: { icon: ArrowLeftRight, bg: "#3FA9F5" },
} as const;

const SIGN = { income: "+", expense: "−", transfer: "" } as const;

interface TransactionItemProps {
  transaction: TransactionListItem;
  // Diisi kalau baris tidak berada di bawah judul tanggal (mis. "Baru saja" di Beranda).
  dateLabel?: string;
}

export function TransactionItem({ transaction, dateLabel }: TransactionItemProps) {
  const router = useRouter();
  // date = "YYYY-MM-DDTHH:mm"; baris lama bisa hanya tanggal (tanpa jam).
  const time = transaction.date.split("T")[1]?.slice(0, 5).replace(":", ".");
  const description = descriptionToPlainText(transaction.description).replace(/\s*\n\s*/g, " · ");
  const typeIcon = TYPE_ICON[transaction.type];
  const Icon = typeIcon.icon;
  const subtitle = [
    transaction.type === "transfer"
      ? `${transaction.account} → ${transaction.transferAccount}`
      : transaction.account,
    transaction.category,
    ...(transaction.labels ?? []).map((name) => `#${name}`),
    dateLabel ?? time,
    transaction.hasAttachment ? "📎" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      className="flex-row items-center gap-3 rounded-[20px] bg-white py-2.5 pl-2.5 pr-3.5"
      onPress={() =>
        router.push({
          pathname: "/transactions/[id]/edit",
          params: { id: transaction.id },
        })
      }
    >
      <View className="size-10 items-center justify-center rounded-2xl" style={{ backgroundColor: typeIcon.bg }}>
        <Icon size={20} color="#FFFFFF" />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
          {transaction.note}
        </Text>
        <Text className="text-xs text-neutral-600" numberOfLines={1}>
          {subtitle}
        </Text>
        {description ? (
          <Text className="text-xs text-neutral-500" numberOfLines={1}>
            {description}
          </Text>
        ) : null}
      </View>
      <Text
        className={`text-sm font-extrabold ${transaction.type === "income" ? "text-emerald-700" : "text-neutral-900"}`}
      >
        {SIGN[transaction.type]}
        {formatCurrency(transaction.amount)}
      </Text>
    </Pressable>
  );
}

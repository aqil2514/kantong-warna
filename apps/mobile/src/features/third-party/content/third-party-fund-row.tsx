import { Pressable, Text, View } from "react-native";
import { ArrowLeftRight, ArrowRightFromLine, TrendingUp, X } from "lucide-react-native";
import { formatCurrency } from "@/lib/utils";
import { formatDate } from "@/features/investments/content/pl";
import type { ThirdPartyFundHistoryRow } from "@/shared/third-party-funds";

// Catatan bawaan form tidak menambah informasi, jadi tidak ditampilkan.
const DEFAULT_NOTES = ["Titip dana", "Ambil dana", "Pindah dana pihak ketiga"];

// onPress hanya untuk baris direct (edit); baris transfer cuma bisa dihapus.
export function ThirdPartyFundRow({
  fund,
  onPress,
  onDelete,
}: {
  fund: ThirdPartyFundHistoryRow;
  onPress?: () => void;
  onDelete: () => void;
}) {
  const isIn = fund.direction === "in";
  // Baris transfer: "masuk" = dipindahkan KE kontak/akun ini, "keluar" = dipindahkan DARI sini.
  const label = fund.isTransfer ? (isIn ? "Pindah masuk" : "Pindah keluar") : isIn ? "Titip" : "Ambil";
  const Icon = fund.isTransfer ? ArrowLeftRight : isIn ? TrendingUp : ArrowRightFromLine;
  const color = fund.isTransfer ? "#7C5CFF" : isIn ? "#22B88F" : "#FF7A59";
  const note = fund.note && !DEFAULT_NOTES.includes(fund.note) ? fund.note : null;

  return (
    <View className="flex-row items-center gap-1 rounded-[20px] bg-white py-2 pl-2.5 pr-1.5">
      <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        className="flex-1 flex-row items-center gap-2.5"
        disabled={!onPress}
        onPress={onPress}
      >
        <View className="size-9 items-center justify-center rounded-xl" style={{ backgroundColor: color }}>
          <Icon size={18} color="#FFFFFF" />
        </View>
        <View className="flex-1">
          <Text className="text-[13px] font-bold text-neutral-900" numberOfLines={1}>
            {label} · {fund.contactName}
          </Text>
          <Text className="text-[11px] text-neutral-600" numberOfLines={1}>
            {formatDate(fund.date)} · {fund.accountName}
          </Text>
          {note && (
            <Text className="text-[11px] text-neutral-600" numberOfLines={2}>
              {note}
            </Text>
          )}
        </View>
        <Text className={`text-[13px] font-extrabold ${isIn ? "text-green-700" : "text-red-700"}`}>
          {isIn ? "+" : "−"}
          {formatCurrency(fund.amount)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Hapus riwayat ${label} · ${fund.contactName}`}
        className="h-10 w-8 items-center justify-center"
        onPress={onDelete}
      >
        <X size={16} color="#5F5D79" />
      </Pressable>
    </View>
  );
}

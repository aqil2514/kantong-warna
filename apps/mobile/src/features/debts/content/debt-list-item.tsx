import { Alert, Pressable, Text, View } from "react-native";
import type { DebtListRow } from "@/shared/debts";
import { formatDebtDate } from "../format-debt-date";
import { DebtCard } from "./debt-card";

export function DebtListItem({
  debt,
  onPay,
  onWriteOff,
}: {
  debt: DebtListRow;
  onPay: (debt: DebtListRow) => void;
  onWriteOff: (debt: DebtListRow) => void;
}) {
  const directionLabel = debt.type === "receivable" ? "Piutang" : "Utang";

  function confirmWriteOff() {
    Alert.alert(
      `Tandai ${directionLabel.toLowerCase()} ini dihapuskan?`,
      "Dipakai untuk kasus yang bukan pelunasan penuh (mis. diikhlaskan) — sisa berhenti dihitung aktif, saldo akun ikut disesuaikan ke nol. Tindakan ini tidak bisa dibatalkan.",
      [
        { text: "Batal", style: "cancel" },
        { text: "Tandai Dihapuskan", style: "destructive", onPress: () => onWriteOff(debt) },
      ]
    );
  }

  return (
    <DebtCard
      debtId={debt.id}
      type={debt.type}
      status={debt.status}
      title={debt.contact_name ?? "—"}
      subtitle={formatDebtDate(debt.date)}
      amount={debt.remaining}
      actions={
        debt.status === "ongoing" && (
          <View className="flex-row gap-2 py-2">
            <Pressable
              accessibilityRole="button"
              onPress={() => onPay(debt)}
              className="h-[42px] flex-1 items-center justify-center rounded-full bg-navy active:opacity-80"
            >
              <Text className="text-[13px] font-bold text-white">
                {debt.type === "receivable" ? "Catat pelunasan" : "Catat pembayaran"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tandai dihapuskan"
              onPress={confirmWriteOff}
              className="h-[42px] items-center justify-center rounded-full border-2 border-red-200 bg-white px-3.5 active:opacity-80"
            >
              <Text className="text-[13px] font-bold text-red-700">Dihapuskan</Text>
            </Pressable>
          </View>
        )
      }
    />
  );
}

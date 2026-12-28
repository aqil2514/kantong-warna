import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useDatabase } from "@/lib/database";
import { formatCurrency } from "@/lib/utils";
import { getDebtPayments, type DebtPaymentRow } from "@/shared/debts";
import { formatDebtDate } from "../format-debt-date";

export function PaymentsList({ debtId }: { debtId: string }) {
  const db = useDatabase();
  const [payments, setPayments] = useState<DebtPaymentRow[] | null>(null);

  // useFocusEffect (bukan useEffect biasa) — row ini TIDAK unmount saat
  // navigasi ke /transactions/new untuk catat pelunasan lalu
  // router.back() ke sini, jadi dependency [db, debtId] yang tidak
  // berubah tidak akan pernah re-run useEffect biasa. Row jadi
  // menampilkan cicilan versi SEBELUM pelunasan baru sampai halaman
  // di-unmount/mount ulang total (keluar-masuk penuh).
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getDebtPayments(db, debtId).then((rows) => {
        if (!cancelled) setPayments(rows);
      });
      return () => {
        cancelled = true;
      };
    }, [db, debtId])
  );

  if (payments === null) {
    return <Text className="border-t border-neutral-100 py-3 text-xs text-neutral-600">Memuat cicilan...</Text>;
  }

  if (payments.length === 0) {
    return <Text className="border-t border-neutral-100 py-3 text-xs text-neutral-600">Belum ada cicilan tercatat.</Text>;
  }

  return (
    <View>
      {payments.map((payment) => (
        <View
          key={payment.id}
          className="min-h-10 flex-row items-center justify-between gap-2 border-t border-neutral-100 py-1"
        >
          <View>
            <Text className="text-xs font-bold text-neutral-900">{formatDebtDate(payment.date)}</Text>
            <Text className="text-[11px] text-neutral-600">{payment.account_name ?? "—"}</Text>
          </View>
          <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(payment.amount)}</Text>
        </View>
      ))}
    </View>
  );
}

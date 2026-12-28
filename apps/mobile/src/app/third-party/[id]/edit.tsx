import { useEffect, useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { useDatabase } from "@/lib/database";
import { EditFundForm } from "@/features/third-party/form/edit-fund-form";
import type { EditFundFormOutput } from "@/features/third-party/form/schema";
import {
  getThirdPartyFund,
  InsufficientThirdPartyFundError,
  ThirdPartyFundEditBlockedError,
  updateThirdPartyFund,
  type ThirdPartyFundHistoryRow,
} from "@/shared/third-party-funds";

const DEFAULT_NOTE = { in: "Titip dana", out: "Ambil dana" } as const;

export default function EditThirdPartyFundPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const db = useDatabase();
  const [fund, setFund] = useState<ThirdPartyFundHistoryRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    getThirdPartyFund(db, id)
      .then(setFund)
      .finally(() => setIsLoading(false));
  }, [db, id]);

  // Stabil antar-render supaya isian tidak di-reset oleh BaseForm.
  const defaultValues = useMemo(
    () => ({ amount: fund?.amount ?? 0, date: fund?.date ?? "", note: fund?.note ?? "" }),
    [fund]
  );

  async function handleSubmit(values: EditFundFormOutput) {
    if (!fund) return;
    setIsPending(true);
    try {
      await updateThirdPartyFund({
        db,
        fundId: fund.id,
        amount: values.amount,
        date: values.date,
        note: values.note.trim() || DEFAULT_NOTE[fund.direction],
      });
      router.back();
    } catch (error) {
      if (error instanceof InsufficientThirdPartyFundError || error instanceof ThirdPartyFundEditBlockedError) {
        Alert.alert("Tidak bisa disimpan", error.message);
      } else {
        Alert.alert("Gagal menyimpan", error instanceof Error ? error.message : "Terjadi kesalahan.");
      }
    } finally {
      setIsPending(false);
    }
  }

  const message = isLoading
    ? "Memuat..."
    : !fund
      ? "Riwayat tidak ditemukan."
      : fund.isTransfer
        ? "Riwayat pindah tempat/kepemilikan tidak bisa diedit. Hapus lalu catat ulang."
        : null;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {message || !fund ? (
        <View className="flex-1 bg-neutral-50">
          <ScreenHeader title="Edit riwayat" />
          <Text className="px-5 text-neutral-600">{message}</Text>
        </View>
      ) : (
        <EditFundForm
          header={
            <View className="gap-1.5">
              <View className="rounded-[22px] bg-navy px-4 py-3.5">
                <Text className="text-xs" style={{ color: "#C9C7E4" }}>
                  {fund.direction === "in" ? "Titip" : "Ambil"} · {fund.contactName}
                </Text>
                <Text className="text-sm font-bold text-white">{fund.accountName}</Text>
              </View>
              <Text className="text-xs leading-[18px] text-neutral-600">
                Akun, kontak, dan jenis tidak bisa diubah. Kalau salah, hapus lalu catat ulang.
              </Text>
            </View>
          }
          defaultValues={defaultValues}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      )}
    </>
  );
}

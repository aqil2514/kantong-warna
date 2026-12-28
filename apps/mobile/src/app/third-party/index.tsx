import { Alert, ScrollView, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDatabase } from "@/lib/database";
import { formatCurrency } from "@/lib/utils";
import {
  deleteThirdPartyFundEntry,
  ThirdPartyFundEditBlockedError,
  type ThirdPartyFundHistoryRow,
} from "@/shared/third-party-funds";
import { PillButton } from "@/components/pill-button";
import { ScreenHeader } from "@/components/screen-header";
import { ThirdPartyAccountCard } from "@/features/third-party/content/third-party-account-card";
import { ThirdPartyFundRow } from "@/features/third-party/content/third-party-fund-row";
import { ThirdPartySummarySection } from "@/features/third-party/content/third-party-summary-section";
import { useThirdPartyData } from "@/features/third-party/content/use-third-party-data";

function SectionTitle({ children }: { children: string }) {
  return <Text className="mt-1 text-[15px] font-extrabold text-neutral-900">{children}</Text>;
}

export default function ThirdPartyPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useDatabase();
  const { accounts, summary, history, isLoading, refetch } = useThirdPartyData();
  const totalHeld = accounts.reduce((sum, account) => sum + account.balance, 0);
  const peopleCount = new Set(summary.map((row) => row.contactId)).size;

  function confirmDelete(fund: ThirdPartyFundHistoryRow) {
    Alert.alert(
      "Hapus riwayat ini?",
      fund.isTransfer
        ? "Ini bagian dari pindah tempat/kepemilikan. Baris pasangannya ikut terhapus sekaligus."
        : "Transaksi terkait ikut terhapus. Tindakan ini tidak bisa dibatalkan.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteThirdPartyFundEntry(db, fund.id);
              await refetch();
            } catch (error) {
              if (error instanceof ThirdPartyFundEditBlockedError) {
                Alert.alert("Tidak bisa dihapus", error.message);
              } else {
                Alert.alert("Gagal menghapus", error instanceof Error ? error.message : "Terjadi kesalahan.");
              }
            }
          },
        },
      ]
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Dana pihak ketiga" />
        {!isLoading && accounts.length === 0 ? (
          <View className="flex-1 items-center justify-center px-5">
            <Text className="text-center text-neutral-600">
              Belum ada akun dana pihak ketiga. Buat lewat menu Akun dengan tipe Dana Pihak Ketiga.
            </Text>
          </View>
        ) : (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
          >
            {isLoading && accounts.length === 0 ? (
              <Text className="text-neutral-600">Memuat...</Text>
            ) : (
              <>
                <View className="rounded-[26px] bg-navy px-[18px] py-4">
                  <Text className="text-xs" style={{ color: "#C9C7E4" }}>
                    Total titipan
                  </Text>
                  <Text className="text-[30px] font-extrabold text-white">{formatCurrency(totalHeld)}</Text>
                  <Text className="text-[13px] font-bold" style={{ color: "#8FF0CC" }}>
                    {accounts.length} akun · {peopleCount} orang
                  </Text>
                </View>

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <PillButton
                      label="Titip / Ambil"
                      variant="primary"
                      onPress={() => router.push({ pathname: "/third-party/record", params: { direction: "in" } })}
                    />
                  </View>
                  <View className="flex-1">
                    <PillButton label="Pindahkan" onPress={() => router.push("/third-party/move")} />
                  </View>
                </View>

                <SectionTitle>Per kontak</SectionTitle>
                <ThirdPartySummarySection summary={summary} />

                <SectionTitle>Akun</SectionTitle>
                {accounts.map((account) => (
                  <ThirdPartyAccountCard key={account.id} account={account} />
                ))}

                <SectionTitle>Riwayat</SectionTitle>
                {history.length === 0 ? (
                  <Text className="text-sm text-neutral-600">Belum ada riwayat titip/ambil.</Text>
                ) : (
                  history.map((fund) => (
                    <ThirdPartyFundRow
                      key={fund.id}
                      fund={fund}
                      onPress={
                        fund.isTransfer
                          ? undefined
                          : () => router.push({ pathname: "/third-party/[id]/edit", params: { id: fund.id } })
                      }
                      onDelete={() => confirmDelete(fund)}
                    />
                  ))
                )}
              </>
            )}
          </ScrollView>
        )}
      </View>
    </>
  );
}

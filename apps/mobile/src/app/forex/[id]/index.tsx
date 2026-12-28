import { useRef } from "react";
import { ScrollView, Text, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "@/components/pill-button";
import { ScreenHeader } from "@/components/screen-header";
import { ForexDetailStats } from "@/features/forex/content/forex-detail-stats";
import { ForexPurchaseRowItem, ForexSaleRowItem } from "@/features/forex/content/forex-rows";
import { UpdateRateSheet, type UpdateRateSheetRef } from "@/features/forex/content/update-rate-sheet";
import { useForexDetail } from "@/features/forex/content/use-forex";

export default function ForexDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { detail, isLoading, refetch } = useForexDetail(id);
  const updateRateRef = useRef<UpdateRateSheetRef>(null);

  if (!detail) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="flex-1 bg-neutral-50">
          <ScreenHeader title="Detail valas" />
          <Text className="px-5 text-neutral-500">{isLoading ? "Memuat..." : "Akun tidak ditemukan."}</Text>
        </View>
      </>
    );
  }

  const { account, purchases, sales, totalRealizedPl } = detail;

  function openTransaction(transactionId: string | null) {
    if (!transactionId) return undefined;
    return () => router.push({ pathname: "/transactions/[id]/edit", params: { id: transactionId } });
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
      <ScreenHeader title={account.name} />
      <ScrollView
        contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      >
        <ForexDetailStats
          account={account}
          totalRealizedPl={totalRealizedPl}
          onPressUpdateRate={() => updateRateRef.current?.present()}
        />

        <View className="flex-row gap-2">
          <View className="flex-1">
            <PillButton
              label="Beli"
              variant="primary"
              onPress={() => router.push({ pathname: "/forex/[id]/purchase", params: { id: account.id } })}
            />
          </View>
          <View className="flex-1">
            <PillButton label="Jual" onPress={() => router.push({ pathname: "/forex/[id]/sell", params: { id: account.id } })} />
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-[15px] font-extrabold text-neutral-900">Riwayat pembelian</Text>
          {purchases.length === 0 ? (
            <Text className="text-neutral-500">Belum ada riwayat pembelian.</Text>
          ) : (
            purchases.map((purchase) => (
              <ForexPurchaseRowItem
                key={purchase.id}
                purchase={purchase}
                currency={account.currency}
                onPress={openTransaction(purchase.transactionId)}
              />
            ))
          )}
        </View>

        <View className="gap-2">
          <Text className="text-[15px] font-extrabold text-neutral-900">Riwayat penjualan</Text>
          {sales.length === 0 ? (
            <Text className="text-neutral-500">Belum ada riwayat penjualan.</Text>
          ) : (
            sales.map((sale) => (
              <ForexSaleRowItem
                key={sale.id}
                sale={sale}
                currency={account.currency}
                onPress={openTransaction(sale.transactionId)}
              />
            ))
          )}
        </View>
      </ScrollView>
      </View>

      <UpdateRateSheet
        ref={updateRateRef}
        accountId={account.id}
        currency={account.currency}
        remainingUnit={account.remainingUnit}
        currentRate={account.currentRate}
        onUpdated={refetch}
      />
    </>
  );
}

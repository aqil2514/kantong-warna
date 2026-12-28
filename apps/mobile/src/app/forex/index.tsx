import { ScrollView, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/screen-header";
import { ForexAccountCard } from "@/features/forex/content/forex-account-card";
import { ForexSummaryStats } from "@/features/forex/content/forex-summary-stats";
import { useForexAccounts } from "@/features/forex/content/use-forex";

export default function ForexPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { accounts, isLoading } = useForexAccounts();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Valas" />
        <ScrollView
          // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
          contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
        >
          {isLoading && accounts.length === 0 ? (
            <Text className="text-neutral-500">Memuat...</Text>
          ) : accounts.length === 0 ? (
            <Text className="py-10 text-center text-neutral-500">
              Belum ada akun valas. Buat lewat menu Akun dengan tipe Valas.
            </Text>
          ) : (
            <>
              <ForexSummaryStats accounts={accounts} />
              {accounts.map((account) => (
                <ForexAccountCard
                  key={account.id}
                  account={account}
                  onPress={() => router.push({ pathname: "/forex/[id]", params: { id: account.id } })}
                />
              ))}
            </>
          )}
        </ScrollView>
      </View>
    </>
  );
}

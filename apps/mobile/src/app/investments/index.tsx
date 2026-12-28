import { ScrollView, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/screen-header";
import { InvestmentAccountCard } from "@/features/investments/content/investment-account-card";
import { InvestmentSummaryStats } from "@/features/investments/content/investment-summary-stats";
import { useInvestmentAccounts } from "@/features/investments/content/use-investment-accounts";

export default function InvestmentsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { accounts, isLoading } = useInvestmentAccounts();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Investasi" />
        <ScrollView
          // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
          contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
        >
          {isLoading && accounts.length === 0 ? (
            <Text className="text-neutral-500">Memuat...</Text>
          ) : accounts.length === 0 ? (
            <Text className="py-10 text-center text-neutral-500">
              Belum ada akun investasi. Buat lewat menu Akun dengan tipe Investasi.
            </Text>
          ) : (
            <>
              <InvestmentSummaryStats accounts={accounts} />
              {accounts.map((account) => (
                <InvestmentAccountCard
                  key={account.id}
                  account={account}
                  onPress={() => router.push({ pathname: "/investments/[id]", params: { id: account.id } })}
                />
              ))}
            </>
          )}
        </ScrollView>
      </View>
    </>
  );
}

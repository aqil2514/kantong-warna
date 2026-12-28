import { useMemo, useState } from "react";
import { Stack, useRouter } from "expo-router";
import { Text, View } from "react-native";
import { ScreenHeader } from "@/components/screen-header";
import { ToggleSwitch } from "@/components/toggle-switch";
import { AccountList } from "@/features/accounts/content/account-list";
import { useAccounts } from "@/features/accounts/content/use-accounts";

export default function AccountsPage() {
  const router = useRouter();
  const { accounts, isLoading, toggleActive } = useAccounts();
  const [showInactive, setShowInactive] = useState(false);

  const inactiveCount = useMemo(() => accounts.filter((account) => !account.isActive).length, [accounts]);
  const visibleAccounts = useMemo(
    () => (showInactive ? accounts : accounts.filter((account) => account.isActive)),
    [accounts, showInactive]
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Akun" addLabel="Tambah akun atau grup" onAdd={() => router.push("/accounts/new")} />

        <AccountList
          accounts={visibleAccounts}
          header={
            <View className="flex-row items-center justify-between rounded-[18px] bg-white px-3.5">
              <Text className="text-[13px] font-semibold text-neutral-900">
                Tampilkan akun nonaktif{inactiveCount > 0 ? ` (${inactiveCount})` : ""}
              </Text>
              <ToggleSwitch
                accessibilityLabel="Tampilkan akun nonaktif"
                value={showInactive}
                onToggle={() => setShowInactive((prev) => !prev)}
              />
            </View>
          }
          emptyMessage={accounts.length > 0 ? "Tidak ada akun aktif." : undefined}
          isLoading={isLoading}
          onToggleActive={toggleActive}
          onEditGroup={(groupId) =>
            router.push({ pathname: "/accounts/group/[id]/edit", params: { id: groupId } })
          }
        />
      </View>
    </>
  );
}

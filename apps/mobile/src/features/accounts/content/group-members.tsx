import { createElement } from "react";
import { Text, View } from "react-native";
import { resolveAccountColorHex } from "@/lib/account-colors";
import { resolveAccountIcon } from "@/lib/account-icons";
import { formatCurrency } from "@/lib/utils";
import { useAccounts } from "./use-accounts";

export function GroupMembers({ groupId }: { groupId: string }) {
  const { accounts, isLoading } = useAccounts();
  const members = accounts.filter((account) => account.groupId === groupId);

  if (isLoading && members.length === 0) return null;

  return (
    <View className="gap-2">
      <Text className="text-xs font-bold text-neutral-600">{members.length} akun di grup ini</Text>
      {members.map((account) => (
        <View key={account.id} className="flex-row items-center gap-3 rounded-[20px] bg-white py-2 pl-2.5 pr-3.5">
          <View
            className="size-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: resolveAccountColorHex(account.color) }}
          >
            {createElement(resolveAccountIcon(account.icon), { size: 18, color: "#FFFFFF" })}
          </View>
          <Text className="flex-1 text-sm font-bold text-neutral-900" numberOfLines={1}>
            {account.name}
          </Text>
          <Text className="text-[13px] font-extrabold text-neutral-900">{formatCurrency(account.balance)}</Text>
        </View>
      ))}
      <Text className="text-xs leading-[18px] text-neutral-600">
        Kalau grup dihapus, akunnya tidak ikut terhapus dan pindah ke &quot;Tanpa grup&quot;.
      </Text>
    </View>
  );
}

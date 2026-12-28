import { createElement } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ToggleSwitch } from "@/components/toggle-switch";
import { formatCurrency } from "@/lib/utils";
import { resolveAccountIcon } from "@/lib/account-icons";
import { resolveAccountColorHex } from "@/lib/account-colors";
import { ACCOUNT_TYPE_OPTIONS } from "@/lib/account-types";
import { AccountListItem as AccountListItemType } from "../types";

export function AccountListItem({
  account,
  onToggleActive,
}: {
  account: AccountListItemType;
  onToggleActive: (id: string, nextIsActive: boolean) => void;
}) {
  const router = useRouter();
  const typeOption = ACCOUNT_TYPE_OPTIONS[account.accountType];

  return (
    <View className="flex-row items-center gap-2.5 rounded-[20px] bg-white py-1 pl-2.5 pr-3">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/accounts/[id]/edit", params: { id: account.id } })}
        className={`flex-1 flex-row items-center gap-2.5 py-1 ${account.isActive ? "" : "opacity-50"}`}
      >
        <View
          className="size-10 items-center justify-center rounded-[14px]"
          style={{ backgroundColor: resolveAccountColorHex(account.color) }}
        >
          {createElement(resolveAccountIcon(account.icon), { size: 18, color: "#FFFFFF" })}
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
            {account.name}
          </Text>
          {typeOption && <Text className="text-xs text-neutral-600">{typeOption.label}</Text>}
        </View>
        <Text className="text-sm font-extrabold text-neutral-900">{formatCurrency(account.balance)}</Text>
      </Pressable>
      <ToggleSwitch
        accessibilityLabel={`${account.isActive ? "Nonaktifkan" : "Aktifkan"} ${account.name}`}
        value={account.isActive}
        onToggle={() => onToggleActive(account.id, !account.isActive)}
      />
    </View>
  );
}

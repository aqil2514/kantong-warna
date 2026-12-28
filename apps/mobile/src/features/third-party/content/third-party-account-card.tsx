import { Text, View } from "react-native";
import { Landmark } from "lucide-react-native";
import { formatCurrency } from "@/lib/utils";
import type { ThirdPartyAccountSummary } from "@/shared/third-party-funds";

export function ThirdPartyAccountCard({ account }: { account: ThirdPartyAccountSummary }) {
  const subtitle = [account.groupName, !account.isActive && "Nonaktif"].filter(Boolean).join(" · ");

  return (
    <View className="flex-row items-center gap-3 rounded-[20px] bg-white py-2 pl-2.5 pr-3.5">
      <View className="size-10 items-center justify-center rounded-[14px]" style={{ backgroundColor: "#3FA9F5" }}>
        <Landmark size={20} color="#FFFFFF" />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
          {account.name}
        </Text>
        {subtitle ? (
          <Text className="text-[11px] text-neutral-600" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text className="text-sm font-extrabold text-neutral-900">{formatCurrency(account.balance)}</Text>
    </View>
  );
}

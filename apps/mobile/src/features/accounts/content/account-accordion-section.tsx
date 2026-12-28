import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { formatCurrency } from "@/lib/utils";
import { AccountGroupSection } from "../utils/group-by-account-group";
import { AccountListItem } from "./account-list-item";

export function AccountAccordionSection({
  section,
  onToggleActive,
  onEditGroup,
}: {
  section: AccountGroupSection;
  onToggleActive: (id: string, nextIsActive: boolean) => void;
  onEditGroup: (groupId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const totalBalance = section.data.reduce((sum, account) => sum + account.balance, 0);
  const Chevron = open ? ChevronUp : ChevronDown;
  const toggleOpen = () => setOpen((prev) => !prev);

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={toggleOpen}
          className="min-h-8 flex-1 flex-row items-center gap-2"
        >
          <Text className="flex-1 text-[15px] font-extrabold text-neutral-900" numberOfLines={1}>
            {section.title}
          </Text>
          <Text className="text-[13px] font-bold text-neutral-600">{formatCurrency(totalBalance)}</Text>
        </Pressable>
        {section.groupId != null && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit grup ${section.title}`}
            hitSlop={8}
            onPress={() => onEditGroup(section.groupId!)}
            className="size-8 items-center justify-center"
          >
            <Text className="text-xs font-bold text-grape">Edit</Text>
          </Pressable>
        )}
        <Pressable hitSlop={10} onPress={toggleOpen}>
          <Chevron size={16} color="#24223F" />
        </Pressable>
      </View>

      {open &&
        section.data.map((account) => (
          <AccountListItem key={account.id} account={account} onToggleActive={onToggleActive} />
        ))}
    </View>
  );
}

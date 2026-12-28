import type { ReactElement } from "react";
import { FlatList, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AccountListItem as AccountListItemType } from "../types";
import { groupByAccountGroup } from "../utils/group-by-account-group";
import { AccountAccordionSection } from "./account-accordion-section";

interface AccountListProps {
  accounts: AccountListItemType[];
  isLoading: boolean;
  header: ReactElement;
  emptyMessage?: string;
  onToggleActive: (id: string, nextIsActive: boolean) => void;
  onEditGroup: (groupId: string) => void;
}

export function AccountList({
  accounts,
  isLoading,
  header,
  emptyMessage = "Belum ada akun.",
  onToggleActive,
  onEditGroup,
}: AccountListProps) {
  const insets = useSafeAreaInsets();

  return (
    <FlatList
      data={groupByAccountGroup(accounts)}
      keyExtractor={(section) => section.id}
      // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
      contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        isLoading ? undefined : <Text className="py-10 text-center text-neutral-500">{emptyMessage}</Text>
      }
      renderItem={({ item: section }) => (
        <AccountAccordionSection
          section={section}
          onToggleActive={onToggleActive}
          onEditGroup={onEditGroup}
        />
      )}
    />
  );
}

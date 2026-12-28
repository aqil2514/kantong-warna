import type { ReactElement } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight } from "lucide-react-native";
import { InitialAvatar } from "@/components/initial-avatar";
import { ContactListItem } from "../types";

interface ContactListProps {
  contacts: ContactListItem[];
  header: ReactElement;
  isLoading: boolean;
  hasAnyContact: boolean;
  onPress: (id: string) => void;
}

export function ContactList({ contacts, header, isLoading, hasAnyContact, onPress }: ContactListProps) {
  const insets = useSafeAreaInsets();

  return (
    <FlatList
      data={contacts}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
      contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        isLoading ? undefined : (
          <Text className="py-10 text-center text-neutral-500">
            {hasAnyContact ? "Tidak ada kontak yang cocok dengan pencarian." : "Belum ada kontak."}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          className="min-h-14 flex-row items-center gap-3 rounded-[20px] bg-white py-2 pl-2.5 pr-3.5"
          onPress={() => onPress(item.id)}
        >
          <InitialAvatar id={item.id} name={item.name} />
          <View className="flex-1">
            <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
              {item.name}
            </Text>
            <Text className="text-xs text-neutral-600" numberOfLines={1}>
              {item.note || "Belum ada catatan"}
            </Text>
          </View>
          <ChevronRight size={16} color="#5F5D79" />
        </Pressable>
      )}
    />
  );
}

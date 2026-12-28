import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatCurrency } from "@/lib/utils";
import type { ContactDebtSummary } from "@/shared/debts";
import { ContactSummaryCard } from "./contact-summary-card";

function TotalTile({ label, value, toneClass }: { label: string; value: number; toneClass: string }) {
  return (
    <View className="flex-1 rounded-[22px] bg-navy px-3.5 py-3">
      <Text className="text-[11px] text-neutral-300">{label}</Text>
      <Text className={`text-[19px] font-extrabold ${toneClass}`} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(value)}
      </Text>
    </View>
  );
}

export function ContactSummaryList({
  summary,
  isLoading,
  onPressContact,
}: {
  summary: ContactDebtSummary[];
  isLoading: boolean;
  onPressContact: (contactId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const receivable = summary.reduce((sum, contact) => sum + contact.receivable_remaining, 0);
  const payable = summary.reduce((sum, contact) => sum + contact.payable_remaining, 0);

  return (
    <FlatList
      data={summary}
      keyExtractor={(item) => item.contact_id}
      // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
      contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={
        summary.length > 0 ? (
          <View className="flex-row gap-2">
            <TotalTile label="Sisa piutang" value={receivable} toneClass="text-[#8FF0CC]" />
            <TotalTile label="Sisa utang" value={payable} toneClass="text-[#FFB8A3]" />
          </View>
        ) : undefined
      }
      ListEmptyComponent={
        isLoading ? undefined : (
          <Text className="py-10 text-center text-neutral-500">
            Belum ada kontak yang punya piutang/utang tercatat.
          </Text>
        )
      }
      renderItem={({ item }) => (
        <ContactSummaryCard contact={item} onPress={() => onPressContact(item.contact_id)} />
      )}
    />
  );
}

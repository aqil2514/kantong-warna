import { Text, View } from "react-native";
import { InitialAvatar } from "@/components/initial-avatar";
import { formatCurrency } from "@/lib/utils";
import type { ThirdPartySummaryRow } from "@/shared/third-party-funds";

// Dikelompokkan per kontak (total titipan orang itu). Rincian per akun hanya kalau titipannya tersebar.
export function ThirdPartySummarySection({ summary }: { summary: ThirdPartySummaryRow[] }) {
  const byContact = new Map<string, { name: string; total: number; rows: ThirdPartySummaryRow[] }>();
  for (const row of summary) {
    const entry = byContact.get(row.contactId) ?? { name: row.contactName, total: 0, rows: [] };
    entry.total += row.remaining;
    entry.rows.push(row);
    byContact.set(row.contactId, entry);
  }

  if (byContact.size === 0) {
    return <Text className="text-sm text-neutral-600">Belum ada titipan yang tercatat.</Text>;
  }

  return (
    <View className="gap-2">
      {[...byContact.entries()].map(([contactId, entry]) => (
        <View key={contactId} className="min-h-14 flex-row items-center gap-3 rounded-[20px] bg-white py-2 pl-2.5 pr-3.5">
          <InitialAvatar id={contactId} name={entry.name} />
          <View className="flex-1">
            <Text className="text-sm font-bold text-neutral-900" numberOfLines={1}>
              {entry.name}
            </Text>
            {entry.rows.length > 1 &&
              entry.rows.map((row) => (
                <Text key={row.accountId} className="text-[11px] text-neutral-600" numberOfLines={1}>
                  {row.accountName}: {formatCurrency(row.remaining)}
                </Text>
              ))}
          </View>
          <Text className="text-sm font-extrabold text-neutral-900">{formatCurrency(entry.total)}</Text>
        </View>
      ))}
    </View>
  );
}

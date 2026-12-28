import { Pressable, Text, View } from "react-native";
import { InitialAvatar } from "@/components/initial-avatar";
import { formatCurrency } from "@/lib/utils";
import type { ContactDebtSummary } from "@/shared/debts";
import { DirectionBadge } from "./debt-badges";

export function ContactSummaryCard({
  contact,
  onPress,
}: {
  contact: ContactDebtSummary;
  onPress: () => void;
}) {
  const hasReceivable = contact.receivable_active > 0;
  const hasPayable = contact.payable_active > 0;

  return (
    <Pressable accessibilityRole="button" className="gap-2.5 rounded-[22px] bg-white p-3.5" onPress={onPress}>
      <View className="flex-row items-center gap-2.5">
        <InitialAvatar id={contact.contact_id} name={contact.contact_name} />
        <Text className="flex-1 text-[15px] font-extrabold text-neutral-900" numberOfLines={1}>
          {contact.contact_name}
        </Text>
        {hasReceivable && <DirectionBadge type="receivable" />}
        {hasPayable && <DirectionBadge type="payable" />}
      </View>

      {hasReceivable && (
        <DirectionRow
          label="Piutang"
          active={contact.receivable_active}
          paid={contact.receivable_paid}
          remaining={contact.receivable_remaining}
          toneClass="text-emerald-700"
        />
      )}
      {hasPayable && (
        <DirectionRow
          label="Utang"
          active={contact.payable_active}
          paid={contact.payable_paid}
          remaining={contact.payable_remaining}
          toneClass="text-red-700"
        />
      )}
    </Pressable>
  );
}

function DirectionRow({
  label,
  active,
  paid,
  remaining,
  toneClass,
}: {
  label: string;
  active: number;
  paid: number;
  remaining: number;
  toneClass: string;
}) {
  return (
    <View className="flex-row gap-1.5 border-t border-neutral-100 pt-2">
      <Amount label={`${label} aktif`} value={active} />
      <Amount label="Terbayar" value={paid} />
      <Amount label="Belum dibayar" value={remaining} toneClass={toneClass} />
    </View>
  );
}

function Amount({ label, value, toneClass = "text-neutral-900" }: { label: string; value: number; toneClass?: string }) {
  return (
    <View className="flex-1">
      <Text className="text-[11px] text-neutral-600">{label}</Text>
      <Text className={`text-[13px] font-extrabold ${toneClass}`} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(value)}
      </Text>
    </View>
  );
}

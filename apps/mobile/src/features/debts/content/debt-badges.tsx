import { Text, View } from "react-native";
import { DEBT_STATUS_LABEL } from "../status-labels";

function Pill({ label, box, text }: { label: string; box: string; text: string }) {
  return (
    <View className={`shrink-0 rounded-full px-2 py-[3px] ${box}`}>
      <Text className={`text-[11px] font-bold ${text}`}>{label}</Text>
    </View>
  );
}

export function DirectionBadge({ type }: { type: "receivable" | "payable" }) {
  return type === "receivable" ? (
    <Pill label="Piutang" box="bg-emerald-100" text="text-emerald-700" />
  ) : (
    <Pill label="Utang" box="bg-red-100" text="text-red-700" />
  );
}

const STATUS_CLASS: Record<string, { box: string; text: string }> = {
  ongoing: { box: "bg-blue-100", text: "text-blue-700" },
  paid: { box: "bg-neutral-100", text: "text-neutral-600" },
  written_off: { box: "bg-amber-100", text: "text-amber-700" },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_CLASS[status] ?? STATUS_CLASS.paid;
  return <Pill label={DEBT_STATUS_LABEL[status] ?? status} {...style} />;
}

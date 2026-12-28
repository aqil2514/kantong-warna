import { Pressable, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { formatUnit } from "../content/pl";

type SellAllCheckboxProps = {
  checked: boolean;
  remainingUnit: number;
  unitLabel: string;
  onChange: (next: boolean) => void;
};

// Mengisi jumlah unit dengan seluruh sisa yang bisa dijual/dihapus dan mengunci kolomnya.
export function SellAllCheckbox({ checked, remainingUnit, unitLabel, onChange }: SellAllCheckboxProps) {
  const disabled = remainingUnit <= 0;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      className="-mt-2 min-h-9 flex-row items-center gap-2.5 disabled:opacity-40"
      disabled={disabled}
      onPress={() => onChange(!checked)}
    >
      <View
        className={`size-[22px] items-center justify-center rounded-[7px] border-2 border-navy ${checked ? "bg-navy" : "bg-white"}`}
      >
        {checked && <Check size={14} color="#FFFFFF" />}
      </View>
      <Text className="text-[13px] font-semibold text-neutral-900">
        {`Semua unit (${formatUnit(remainingUnit)} ${unitLabel || "unit"})`}
      </Text>
    </Pressable>
  );
}

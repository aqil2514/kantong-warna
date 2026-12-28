import { Pressable, Text, View } from "react-native";
import { formatDecimalDisplay } from "@/components/forms/form-fields/decimal-input";

export type ForexField = "unit" | "rate";

type ForexAmountFieldsProps = {
  currency: string;
  unit: unknown;
  rate: unknown;
  // Kolom yang sedang diisi lewat keypad; null = keypad tertutup.
  focused: ForexField | null;
  onFocus: (field: ForexField) => void;
  hint: string;
};

const display = (value: unknown) => (value == null ? "" : formatDecimalDisplay(String(value), true));

export function ForexAmountFields({ currency, unit, rate, focused, onFocus, hint }: ForexAmountFieldsProps) {
  const boxes = [
    { field: "unit" as const, label: `Jumlah ${currency}`, text: display(unit) || "0" },
    { field: "rate" as const, label: `Kurs per ${currency}`, text: `Rp${display(rate) || "0"}` },
  ];

  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        {boxes.map((box) => (
          <Pressable
            key={box.field}
            accessibilityRole="button"
            accessibilityLabel={box.label}
            accessibilityState={{ selected: focused === box.field }}
            onPress={() => onFocus(box.field)}
            className={`h-[58px] flex-1 justify-center rounded-2xl border-2 bg-neutral-50 px-3 ${focused === box.field ? "border-navy" : "border-transparent"}`}
          >
            <Text className="text-[11px] text-neutral-600">{box.label}</Text>
            <Text className="text-lg font-extrabold text-neutral-900" numberOfLines={1} adjustsFontSizeToFit>
              {box.text}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="rounded-[14px] bg-green-100 px-3 py-2">
        <Text className="text-xs font-bold text-green-700">{hint}</Text>
      </View>
    </View>
  );
}

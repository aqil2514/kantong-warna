import { useRef, useState } from "react";
import { Controller, type FieldPath, type FieldValues, type UseFormReturn } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import { PillButton } from "@/components/pill-button";
import { SheetModal } from "@/components/sheet-modal";
import { Keypad } from "@/features/transactions/composer/keypad";
import { formatCurrency } from "@/lib/utils";
import { CARD_LABEL_CLASS } from "../card-style";
import { applyKeypadKey, calculatorValue, formatExpression } from "./calculator-input";

// Isi sheet: hanya terpasang saat sheet terbuka, jadi ekspresinya mulai dari nominal sekarang tiap dibuka.
function AmountCalculator({ initialValue, onSubmit }: { initialValue: string; onSubmit: (value: number) => void }) {
  const [expression, setExpression] = useState(initialValue);
  const value = calculatorValue(expression);

  return (
    <View className="gap-2">
      <Text className="min-h-[18px] text-right text-[13px] text-neutral-600" numberOfLines={1}>
        {/\d[+\-*/]/.test(expression) ? formatExpression(expression) : " "}
      </Text>
      <Text className="text-right text-[26px] font-extrabold text-neutral-900">
        {value === null ? "Tidak bisa dihitung" : formatCurrency(value)}
      </Text>
      <Keypad onPress={(key) => setExpression((prev) => applyKeypadKey(prev, key))} />
      <PillButton
        label="OK"
        variant="primary"
        disabled={value === null}
        onPress={() => onSubmit(Math.max(0, Math.round(value ?? 0)))}
      />
    </View>
  );
}

// Nominal rupiah gaya desain baru: satu kotak besar, diketuk membuka kalkulator.
export function FormFieldAmount<TFieldValues extends FieldValues>({
  form,
  name,
  label = "Nominal",
}: {
  form: UseFormReturn<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label?: string;
}) {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);

  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <View className="gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            className="min-h-[60px] justify-center rounded-2xl bg-white px-3.5 py-2"
            onPress={() => sheetRef.current?.present()}
          >
            <Text className={CARD_LABEL_CLASS}>{label} · ketuk untuk kalkulator</Text>
            <Text className="text-2xl font-extrabold text-neutral-900">{formatCurrency(Number(field.value) || 0)}</Text>
          </Pressable>
          {fieldState.error && <Text className="text-sm text-red-600">{fieldState.error.message}</Text>}

          <SheetModal
            ref={sheetRef}
            stackBehavior="push"
            backdropComponent={(props) => (
              <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
            )}
          >
            <BottomSheetView style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 16 }}>
              <AmountCalculator
                initialValue={Number(field.value) ? String(field.value) : ""}
                onSubmit={(value) => {
                  field.onChange(String(value));
                  sheetRef.current?.dismiss();
                }}
              />
            </BottomSheetView>
          </SheetModal>
        </View>
      )}
    />
  );
}

import { forwardRef, useImperativeHandle, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Ban, Check } from "lucide-react-native";
import { SheetModal } from "@/components/sheet-modal";
import { BudgetTile } from "./budget-tile";

export type BudgetOption = { id: string; name: string; caption: string };

export interface BudgetPickerSheetRef {
  present: () => void;
}

type BudgetPickerSheetProps = {
  options: BudgetOption[];
  value: string | null;
  onSelect: (id: string | null) => void;
  /** Tampilkan pilihan "Tanpa anggaran". */
  allowNone?: boolean;
};

export const BudgetPickerSheet = forwardRef<BudgetPickerSheetRef, BudgetPickerSheetProps>(function BudgetPickerSheet(
  { options, value, onSelect, allowNone },
  ref
) {
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);
  useImperativeHandle(ref, () => ({ present: () => sheet.current?.present() }));

  function choose(id: string | null) {
    onSelect(id);
    sheet.current?.dismiss();
  }

  return (
    <SheetModal
      ref={sheet}
      snapPoints={["65%"]}
      enableDynamicSizing={false}
      stackBehavior="push"
      backdropComponent={(props) => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />}
    >
      <BottomSheetScrollView contentContainerStyle={{ gap: 4, paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }}>
        <Text className="mb-1 text-lg font-extrabold text-neutral-900">Masuk anggaran mana?</Text>
        {options.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected: option.id === value }}
            onPress={() => choose(option.id)}
            className={`flex-row items-center gap-3 rounded-2xl px-3 py-2.5 ${option.id === value ? "bg-neutral-200" : ""}`}
          >
            <BudgetTile id={option.id} name={option.name} />
            <View className="flex-1">
              <Text className="text-sm font-extrabold text-neutral-900" numberOfLines={1}>
                {option.name}
              </Text>
              <Text className="text-[11px] text-neutral-600">{option.caption}</Text>
            </View>
            {option.id === value && <Check size={18} color="#24223F" />}
          </Pressable>
        ))}
        {allowNone && (
          <Pressable
            accessibilityRole="button"
            onPress={() => choose(null)}
            className={`flex-row items-center gap-3 rounded-2xl px-3 py-2.5 ${value === null ? "bg-neutral-200" : ""}`}
          >
            <View className="size-11 items-center justify-center">
              <Ban size={24} color="#5F5D79" />
            </View>
            <Text className="flex-1 text-sm font-bold text-neutral-600">Tanpa anggaran</Text>
          </Pressable>
        )}
      </BottomSheetScrollView>
    </SheetModal>
  );
});

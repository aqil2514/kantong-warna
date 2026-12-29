import { createElement, useRef } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SheetModal } from "@/components/sheet-modal";
import { ACCOUNT_ICON_NAMES, resolveAccountIcon } from "@/lib/account-icons";
import { CARD_LABEL_CLASS, useCardStyle } from "@/components/forms/card-style";
import type { AccountFormOutput, AccountFormValues } from "../schema";

export function IconPickerField() {
  const form = useFormContext<AccountFormValues, unknown, AccountFormOutput>();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);
  const card = useCardStyle();

  return (
    <Controller
      control={form.control}
      name="icon"
      render={({ field }) => {
        const SelectedIcon = resolveAccountIcon(field.value ?? null);

        if (card) {
          // Semua ikon langsung terlihat, tanpa sheet.
          return (
            <View className="gap-1.5">
              <Text className={CARD_LABEL_CLASS}>Ikon</Text>
              <View className="flex-row flex-wrap gap-2">
                {ACCOUNT_ICON_NAMES.map((iconName) => {
                  const selected = (field.value ?? "Wallet") === iconName;
                  return (
                    <Pressable
                      key={iconName}
                      accessibilityRole="button"
                      accessibilityLabel={`Ikon ${iconName}`}
                      accessibilityState={{ selected }}
                      className={`size-10 items-center justify-center rounded-[13px] ${selected ? "bg-navy" : "bg-white"}`}
                      onPress={() => field.onChange(iconName)}
                    >
                      {createElement(resolveAccountIcon(iconName), { size: 19, color: selected ? "#FFFFFF" : "#24223F" })}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        }

        return (
          <View className="gap-2">
            <Text className="text-sm font-medium text-neutral-700">Icon</Text>
            <Pressable
              className="flex-row items-center gap-2 self-start rounded-md border border-neutral-300 px-3 py-2"
              onPress={() => sheetRef.current?.present()}
            >
              {createElement(SelectedIcon, { size: 18, color: "#24223F" })}
              <Text className="text-neutral-900">{field.value ?? "Pilih icon..."}</Text>
            </Pressable>

            <SheetModal
              ref={sheetRef}
              snapPoints={["50%"]}
              enableDynamicSizing={false}
              stackBehavior="push"
              backdropComponent={(props) => (
                <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
              )}
            >
              <BottomSheetView className="flex-1 px-4" style={{ paddingBottom: insets.bottom + 16 }}>
                <Text className="mb-2 text-lg font-semibold text-neutral-900">Pilih Icon</Text>
                <View className="flex-row flex-wrap gap-2">
                  {ACCOUNT_ICON_NAMES.map((iconName) => {
                    const OptionIcon = resolveAccountIcon(iconName);
                    const selected = field.value === iconName;

                    return (
                      <Pressable
                        key={iconName}
                        className={
                          selected
                            ? "items-center justify-center rounded-md bg-neutral-900 p-3"
                            : "items-center justify-center rounded-md border border-neutral-300 p-3"
                        }
                        onPress={() => {
                          field.onChange(iconName);
                          sheetRef.current?.dismiss();
                        }}
                      >
                        {createElement(OptionIcon, { size: 20, color: selected ? "white" : "#24223F" })}
                      </Pressable>
                    );
                  })}
                </View>
              </BottomSheetView>
            </SheetModal>
          </View>
        );
      }}
    />
  );
}

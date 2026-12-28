import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Keyboard, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { SheetModal } from "@/components/sheet-modal";
import { z } from "zod";
import { useDatabase } from "@/lib/database";
import { BaseForm } from "@/components/forms/base-form";
import { FormFieldNumber } from "@/components/forms/form-fields";
import { CardStyleContext } from "@/components/forms/card-style";
import { PillButton } from "@/components/pill-button";
import { updateMarketValue } from "@/shared/investments";

const schema = z.object({
  current_market_value: z.coerce.number().min(0, "Nilai pasar tidak boleh negatif"),
});

type FormValues = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export interface UpdateMarketValueSheetRef {
  present: () => void;
}

interface UpdateMarketValueSheetProps {
  accountId: string;
  currentValue: number;
  onUpdated: () => void;
}

export const UpdateMarketValueSheet = forwardRef<UpdateMarketValueSheetRef, UpdateMarketValueSheetProps>(
  function UpdateMarketValueSheet({ accountId, currentValue, onUpdated }, ref) {
    const db = useDatabase();
    const insets = useSafeAreaInsets();
    const sheetRef = useRef<BottomSheetModal>(null);
    const [isPending, setIsPending] = useState(false);
    // Key naik tiap dibuka supaya input yang tidak jadi disimpan tidak terbawa ke pembukaan berikutnya.
    const [formKey, setFormKey] = useState(0);
    const defaultValues = useMemo<FormValues>(() => ({ current_market_value: currentValue }), [currentValue]);

    useImperativeHandle(ref, () => ({
      present: () => {
        setFormKey((prev) => prev + 1);
        sheetRef.current?.present();
      },
    }));

    async function handleSubmit(values: FormOutput) {
      setIsPending(true);
      try {
        await updateMarketValue(db, accountId, values.current_market_value);
        onUpdated();
        sheetRef.current?.dismiss();
      } finally {
        setIsPending(false);
      }
    }

    return (
      <SheetModal
        ref={sheetRef}
        snapPoints={["45%", "70%"]}
        enableDynamicSizing={false}
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        onChange={(index) => {
          if (index < 0) Keyboard.dismiss();
        }}
        backdropComponent={(props) => (
          <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
        )}
      >
        <BottomSheetScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text className="mb-1 text-base font-extrabold text-neutral-900">Perbarui nilai pasar</Text>
          <Text className="mb-3 text-xs leading-5 text-neutral-600">
            Hanya mengubah nilai pasar dan Unrealized P/L. Modal (saldo akun) tidak berubah.
          </Text>
          <BaseForm
            key={formKey}
            schema={schema}
            defaultValues={defaultValues}
            onSubmit={handleSubmit}
            isPending={isPending}
            renderFooter={(submit) => (
              <PillButton
                label={isPending ? "Menyimpan..." : "Simpan"}
                variant="primary"
                disabled={isPending}
                onPress={submit}
              />
            )}
          >
            {(form) => (
              <CardStyleContext.Provider value>
              <FormFieldNumber
                form={form}
                name="current_market_value"
                label="Nilai Pasar Terkini"
                placeholder="0"
                prefix="Rp"
                grouped
                inBottomSheet
              />
              </CardStyleContext.Provider>
            )}
          </BaseForm>
        </BottomSheetScrollView>
      </SheetModal>
    );
  }
);

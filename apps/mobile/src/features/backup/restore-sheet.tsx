import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Check } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "@/components/pill-button";
import { SheetModal } from "@/components/sheet-modal";
import type { BackupCounts, BackupMeta } from "@/shared/backup/types";
import { COUNT_LABELS, formatBackupTime } from "./format-backup";

export type RestorePreview = { uri: string; meta: BackupMeta; current: BackupCounts };

export interface RestoreSheetRef {
  present: (preview: RestorePreview) => void;
  dismiss: () => void;
}

export const RestoreSheet = forwardRef<RestoreSheetRef, { onConfirm: (uri: string) => void; disabled: boolean }>(
  function RestoreSheet({ onConfirm, disabled }, ref) {
    const insets = useSafeAreaInsets();
    const sheetRef = useRef<BottomSheetModal>(null);
    const [preview, setPreview] = useState<RestorePreview | null>(null);
    const [acknowledged, setAcknowledged] = useState(false);

    useImperativeHandle(ref, () => ({
      present: (next) => {
        setPreview(next);
        setAcknowledged(false);
        sheetRef.current?.present();
      },
      dismiss: () => sheetRef.current?.dismiss(),
    }));

    return (
      <SheetModal
        ref={sheetRef}
        snapPoints={["85%"]}
        enableDynamicSizing={false}
        backdropComponent={(props) => <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />}
      >
        <BottomSheetScrollView contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }}>
          <Text className="text-lg font-extrabold text-neutral-900">Pulihkan cadangan ini?</Text>
          {preview && (
            <>
              <Text className="text-xs text-neutral-600">
                Dibuat {formatBackupTime(preview.meta.createdAt)} di {preview.meta.device === "android" ? "HP" : "PC"}
              </Text>
              <View>
                <View className="flex-row border-b border-neutral-200 py-1">
                  <Text className="flex-1 text-xs font-bold text-neutral-600">Isi</Text>
                  <Text className="w-20 text-right text-xs font-bold text-neutral-600">Sekarang</Text>
                  <Text className="w-24 text-right text-xs font-bold text-neutral-600">Di cadangan</Text>
                </View>
                {COUNT_LABELS.map(([key, label]) => (
                  <View key={key} className="flex-row border-b border-neutral-200 py-1.5">
                    <Text className="flex-1 text-sm text-neutral-900">{label}</Text>
                    <Text className="w-20 text-right text-sm text-neutral-600">{preview.current[key]}</Text>
                    <Text className="w-24 text-right text-sm font-bold text-neutral-900">{preview.meta.counts[key]}</Text>
                  </View>
                ))}
              </View>
              <View className="rounded-2xl bg-amber-50 px-3.5 py-3">
                <Text className="text-xs font-bold text-amber-800">
                  Data di HP ini diganti. Data sekarang disimpan dulu, dan cloud sync dimatikan supaya tidak tertimpa
                  lagi. Untuk menyalakannya, isi lagi URL Worker di Pengaturan.
                </Text>
              </View>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acknowledged }}
                onPress={() => setAcknowledged(!acknowledged)}
                className="h-11 flex-row items-center gap-2.5"
              >
                <View
                  className={`size-5 items-center justify-center rounded-md ${acknowledged ? "bg-navy" : "border-2 border-neutral-300"}`}
                >
                  {acknowledged && <Check size={14} color="#FFFFFF" />}
                </View>
                <Text className="text-sm font-bold text-neutral-900">Saya paham data akan diganti</Text>
              </Pressable>
              <PillButton
                label="Ya, pulihkan"
                variant="danger"
                disabled={!acknowledged || disabled}
                onPress={() => onConfirm(preview.uri)}
              />
            </>
          )}
        </BottomSheetScrollView>
      </SheetModal>
    );
  }
);

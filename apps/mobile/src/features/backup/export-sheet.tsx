import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "@/components/pill-button";
import { SegmentedControl } from "@/components/segmented-control";
import { SheetModal } from "@/components/sheet-modal";
import { ToggleSwitch } from "@/components/toggle-switch";
import { useDatabase } from "@/lib/database";
import { buildExport } from "@/shared/backup/export/build-export";
import type { ExportFormat, ExportOptions, ExportPeriod, Query } from "@/shared/backup/export/types";
import { saveExportFile, shareExportFile } from "./save-export-file";

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "csv", label: "CSV" },
];
const PERIODS: { value: ExportPeriod; label: string }[] = [
  { value: "month", label: "Bulan ini" },
  { value: "year", label: "Tahun ini" },
  { value: "all", label: "Semua" },
];

export interface ExportSheetRef {
  present: () => void;
}

export const ExportSheet = forwardRef<ExportSheetRef>(function ExportSheet(_, ref) {
  const db = useDatabase();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<ExportOptions>({
    format: "xlsx",
    period: "year",
    includeBalances: true,
    includeDebts: false,
  });
  const update = (changes: Partial<ExportOptions>) => setOptions((current) => ({ ...current, ...changes }));

  useImperativeHandle(ref, () => ({ present: () => sheetRef.current?.present() }));

  async function handleExport(target: "share" | "folder") {
    setBusy(true);
    try {
      const query: Query = (sql, params) => db.getAllAsync(sql, params);
      const file = await buildExport(query, options);
      if (target === "share") {
        await shareExportFile(file, options.format);
        sheetRef.current?.dismiss();
      } else if (await saveExportFile(file, options.format)) {
        sheetRef.current?.dismiss();
        Alert.alert("Tersimpan", "File ekspor sudah disimpan.");
      }
    } catch (error) {
      Alert.alert("Gagal mengekspor", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  const include = (key: "includeBalances" | "includeDebts", label: string) => (
    <View className="flex-row items-center justify-between">
      <Text className="text-sm text-neutral-900">{label}</Text>
      <ToggleSwitch value={options[key]} onToggle={() => update({ [key]: !options[key] })} accessibilityLabel={label} />
    </View>
  );

  return (
    <SheetModal
      ref={sheetRef}
      snapPoints={["75%"]}
      enableDynamicSizing={false}
      backdropComponent={(props) => <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />}
    >
      <BottomSheetScrollView contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }}>
        <Text className="text-lg font-extrabold text-neutral-900">Ekspor data</Text>
        <Text className="text-xs font-bold text-neutral-600">Format</Text>
        <SegmentedControl options={FORMATS} value={options.format} onChange={(format) => update({ format })} />
        <Text className="text-xs font-bold text-neutral-600">Periode</Text>
        <SegmentedControl options={PERIODS} value={options.period} onChange={(period) => update({ period })} />
        <Text className="text-xs font-bold text-neutral-600">Isi file</Text>
        <Text className="text-sm text-neutral-900">Transaksi (selalu ikut)</Text>
        {options.format === "xlsx" ? (
          <>
            {include("includeBalances", "Saldo per akun")}
            {include("includeDebts", "Utang piutang")}
          </>
        ) : (
          <Text className="text-xs text-neutral-600">CSV hanya memuat transaksi.</Text>
        )}
        <Text className="text-[11px] text-neutral-600">Untuk dibaca di Excel. Bukan cadangan, tidak bisa dipulihkan.</Text>
        <PillButton
          label={busy ? "Menyiapkan..." : "Ekspor dan bagikan"}
          variant="primary"
          disabled={busy}
          onPress={() => handleExport("share")}
        />
        <PillButton label="Simpan ke folder" disabled={busy} onPress={() => handleExport("folder")} />
      </BottomSheetScrollView>
    </SheetModal>
  );
});

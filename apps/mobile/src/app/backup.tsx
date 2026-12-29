import { useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { Stack } from "expo-router";
import { ScrollView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "@/components/pill-button";
import { ScreenHeader } from "@/components/screen-header";
import { SegmentedControl } from "@/components/segmented-control";
import { ToggleSwitch } from "@/components/toggle-switch";
import { ExportSheet, type ExportSheetRef } from "@/features/backup/export-sheet";
import { formatBackupTime, REASON_LABELS } from "@/features/backup/format-backup";
import { RestoreSheet, type RestorePreview, type RestoreSheetRef } from "@/features/backup/restore-sheet";
import { useBackupScreen } from "@/features/backup/use-backup-screen";
import { KEEP_OPTIONS } from "@/shared/backup/settings";

const KEEP = KEEP_OPTIONS.map((value) => ({ value, label: String(value) }));

/** Nama folder yang bisa dibaca dari URI SAF, mis. ".../tree/primary%3ADownload" menjadi "Download". */
function folderLabel(uri: string) {
  const last = decodeURIComponent(uri.replace(/\/$/, "").split("/").pop() ?? uri);
  return last.split(":").pop() || last;
}

export default function BackupPage() {
  const insets = useSafeAreaInsets();
  const screen = useBackupScreen();
  const restoreRef = useRef<RestoreSheetRef>(null);
  const exportRef = useRef<ExportSheetRef>(null);
  const latest = screen.backups[0];
  const { settings } = screen;

  const openRestore = (preview: RestorePreview | null) => {
    if (preview) restoreRef.current?.present(preview);
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Cadangan" />
        <ScrollView contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: insets.bottom + 28 }}>
          <View className="rounded-[26px] bg-navy px-[18px] py-4">
            <Text className="text-xs text-neutral-300">Cadangan terakhir</Text>
            <Text className="mt-0.5 text-[22px] font-extrabold text-white">
              {latest ? formatBackupTime(latest.meta.createdAt) : "Belum ada"}
            </Text>
            <Text className="mb-3 text-xs text-neutral-300">
              {latest
                ? `${latest.meta.counts.transactions} transaksi dan ${latest.meta.counts.attachments} foto`
                : "Data hanya ada di HP ini."}
            </Text>
            <PillButton
              label={screen.busy ? "Sebentar..." : "Cadangkan sekarang"}
              variant="light"
              disabled={screen.busy}
              onPress={screen.create}
            />
          </View>

          <View className="gap-2.5 rounded-[22px] bg-white px-4 py-3.5">
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-sm font-extrabold text-neutral-900">Cadangkan sendiri</Text>
                <Text className="text-xs text-neutral-600">Saat aplikasi dibuka, sekali sehari</Text>
              </View>
              <ToggleSwitch
                value={settings?.auto ?? false}
                onToggle={() => screen.update({ auto: !settings?.auto })}
                accessibilityLabel="Cadangkan sendiri"
              />
            </View>
            <View className="gap-1.5 border-t border-neutral-200 pt-2.5">
              <Text className="text-sm font-extrabold text-neutral-900">Folder tujuan salinan</Text>
              <Text className="text-xs text-neutral-600">
                {settings?.folderUri
                  ? folderLabel(settings.folderUri)
                  : "Belum dipilih. Cadangan di dalam aplikasi ikut hilang kalau aplikasi dihapus."}
              </Text>
              <PillButton label="Pilih folder" disabled={screen.busy} onPress={screen.pickFolder} />
              {settings?.folderUri && (
                <PillButton label="Berhenti menyalin ke folder" onPress={() => screen.update({ folderUri: null })} />
              )}
            </View>
            <View className="gap-1.5 border-t border-neutral-200 pt-2.5">
              <Text className="text-sm font-extrabold text-neutral-900">Simpan berapa banyak</Text>
              <Text className="text-xs text-neutral-600">
                Cadangan otomatis paling lama dihapus sendiri. Cadangan manual tidak dihapus.
              </Text>
              <SegmentedControl
                options={KEEP}
                value={settings?.keep ?? KEEP_OPTIONS[0]}
                onChange={(keep) => screen.update({ keep })}
              />
            </View>
          </View>

          <Text className="text-[15px] font-extrabold text-neutral-900">Riwayat</Text>
          <View className="rounded-[22px] bg-white px-4 py-1">
            {screen.backups.length === 0 && <Text className="py-3 text-xs text-neutral-600">Belum ada cadangan.</Text>}
            {screen.backups.map((item) => (
              <Pressable
                key={item.uri}
                accessibilityRole="button"
                accessibilityLabel={`Pulihkan cadangan ${formatBackupTime(item.meta.createdAt)}`}
                disabled={screen.busy}
                onPress={async () => openRestore(await screen.preview(item.uri))}
                className="flex-row items-center gap-2.5 py-2.5 active:opacity-70"
              >
                <View className="flex-1">
                  <Text className="text-sm font-bold text-neutral-900">{formatBackupTime(item.meta.createdAt)}</Text>
                  <Text className="text-[11px] text-neutral-600">{item.meta.counts.transactions} transaksi</Text>
                </View>
                <View className="rounded-full bg-neutral-100 px-2.5 py-1">
                  <Text className="text-[11px] font-bold text-neutral-800">{REASON_LABELS[item.meta.reason]}</Text>
                </View>
              </Pressable>
            ))}
          </View>

          {latest && (
            <PillButton label="Bagikan cadangan terakhir" disabled={screen.busy} onPress={() => screen.share(latest)} />
          )}
          <PillButton
            label="Pulihkan dari file lain"
            disabled={screen.busy}
            onPress={async () => openRestore(await screen.pickBackupFile())}
          />
          <PillButton label="Ekspor ke Excel atau CSV" onPress={() => exportRef.current?.present()} />
        </ScrollView>
      </View>

      <RestoreSheet
        ref={restoreRef}
        disabled={screen.busy}
        onConfirm={(uri) => {
          restoreRef.current?.dismiss();
          void screen.restore(uri);
        }}
      />
      <ExportSheet ref={exportRef} />
    </>
  );
}

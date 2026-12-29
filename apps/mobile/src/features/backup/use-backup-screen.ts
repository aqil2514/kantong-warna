import { useCallback, useState } from "react";
import { Alert } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Directory } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { useFocusEffect } from "expo-router";
import { useDatabase } from "@/lib/database";
import { createBackup, currentCounts, openBackup, restoreBackup } from "@/shared/backup/service";
import { readBackupSettings, writeBackupSettings, type BackupSettings } from "@/shared/backup/settings";
import { listBackups, type BackupEntry } from "@/shared/backup/storage";
import { useCloudSync } from "@/shared/cloud-sync";
import type { RestorePreview } from "./restore-sheet";

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function useBackupScreen() {
  const db = useDatabase();
  const { snapshot, reloadConfig } = useCloudSync();
  const [settings, setSettings] = useState<BackupSettings | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setSettings(await readBackupSettings());
    setBackups(listBackups());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  async function run(title: string, task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      Alert.alert(title, errorText(error));
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  const update = (changes: Partial<BackupSettings>) =>
    run("Gagal menyimpan pengaturan", async () => {
      await writeBackupSettings(changes);
    });

  const create = () =>
    run("Gagal mencadangkan", async () => {
      const result = await createBackup(db, "manual");
      Alert.alert(
        "Cadangan dibuat",
        result.folderFailed
          ? "Tersimpan di aplikasi, tetapi salinan ke folder gagal. Pilih ulang foldernya."
          : "Cadangan baru ada di riwayat."
      );
    });

  const pickFolder = () =>
    run("Gagal memilih folder", async () => {
      let folder: Directory;
      try {
        folder = await Directory.pickDirectoryAsync();
      } catch {
        return;
      }
      await writeBackupSettings({ folderUri: folder.uri });
    });

  const share = (entry: BackupEntry) =>
    run("Gagal membagikan cadangan", () =>
      shareAsync(entry.uri, { mimeType: "application/octet-stream", dialogTitle: "Bagikan cadangan" })
    );

  async function preview(uri: string): Promise<RestorePreview | null> {
    try {
      const { meta } = await openBackup(uri);
      return { uri, meta, current: await currentCounts(db) };
    } catch (error) {
      Alert.alert("Gagal membaca cadangan", errorText(error));
      return null;
    }
  }

  async function pickBackupFile(): Promise<RestorePreview | null> {
    const result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
    return result.canceled ? null : preview(result.assets[0].uri);
  }

  const restore = (uri: string) =>
    run("Gagal memulihkan", async () => {
      // Pemulihan tidak boleh berjalan bersamaan dengan sync.
      if (snapshot.status === "syncing") throw new Error("Tunggu sinkronisasi selesai, lalu coba lagi.");
      const result = await restoreBackup(db, uri);
      reloadConfig();
      Alert.alert(
        "Data dipulihkan",
        result.skippedRows > 0
          ? `${result.skippedRows} baris tidak bisa dimasukkan. Data sebelumnya ada di riwayat sebagai "Sebelum pulihkan".`
          : "Cloud sync dimatikan."
      );
    });

  return { settings, backups, busy, update, create, share, pickFolder, preview, pickBackupFile, restore };
}

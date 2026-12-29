"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";

import {
  createBackup,
  getDefaultBackupDir,
  inspectBackup,
  listBackups,
  restoreBackup,
} from "@/shared/backup/backup-api";
import {
  backupSettingsQueryKey,
  readBackupSettings,
  writeBackupSettings,
  type BackupSettings,
} from "@/shared/backup/backup-settings";
import type { BackupInspection } from "@/shared/backup/types";
import { backupsQueryKey } from "@/shared/backup/use-auto-backup";

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function useBackup() {
  const queryClient = useQueryClient();
  const [inspection, setInspection] = useState<BackupInspection | null>(null);

  const settings = useQuery({ queryKey: backupSettingsQueryKey, queryFn: readBackupSettings });
  const folder = settings.data?.folder ?? null;
  const keep = settings.data?.keep ?? 7;

  const defaultFolder = useQuery({ queryKey: ["backup-default-folder"], queryFn: getDefaultBackupDir });
  const backups = useQuery({
    queryKey: [...backupsQueryKey, folder],
    queryFn: () => listBackups(folder),
    enabled: settings.isSuccess,
  });

  const save = useMutation({
    mutationFn: writeBackupSettings,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: backupSettingsQueryKey }),
    onError: (error) => toast.error(`Gagal menyimpan pengaturan cadangan: ${errorText(error)}`),
  });

  const create = useMutation({
    mutationFn: () => createBackup(folder, "manual", keep),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: backupsQueryKey });
      toast.success("Cadangan dibuat");
    },
    onError: (error) => toast.error(`Gagal mencadangkan: ${errorText(error)}`),
  });

  const restore = useMutation({
    mutationFn: (path: string) => restoreBackup(path, folder, keep),
    onSuccess: async (summary) => {
      setInspection(null);
      // Seluruh data berganti dan cloud sync dimatikan.
      await queryClient.invalidateQueries();
      if (summary.skippedRows > 0) {
        toast.warning(`Data dipulihkan, tetapi ${summary.skippedRows} baris tidak bisa dimasukkan.`, {
          duration: Infinity,
          description: "Data sebelumnya tersimpan di riwayat sebagai \"Sebelum pulihkan\".",
        });
      } else {
        toast.success("Data dipulihkan. Cloud sync dimatikan.");
      }
    },
    onError: (error) => toast.error(`Gagal memulihkan: ${errorText(error)}`),
  });

  async function preview(path: string) {
    try {
      setInspection(await inspectBackup(path));
    } catch (error) {
      toast.error(`Gagal membaca cadangan: ${errorText(error)}`);
    }
  }

  async function pickBackupFile() {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Cadangan Kantong Warna", extensions: ["kwbackup"] }],
    });
    if (typeof selected === "string") await preview(selected);
  }

  async function pickFolder() {
    const selected = await open({ directory: true });
    if (typeof selected === "string") save.mutate({ folder: selected });
  }

  return {
    settings: settings.data,
    activeFolder: folder ?? defaultFolder.data ?? null,
    backups: backups.data ?? [],
    isLoading: settings.isLoading || backups.isLoading,
    inspection,
    closeInspection: () => setInspection(null),
    preview,
    pickBackupFile,
    pickFolder,
    update: (changes: Partial<BackupSettings>) => save.mutate(changes),
    create: () => create.mutate(),
    isCreating: create.isPending,
    restore: (path: string) => restore.mutate(path),
    isRestoring: restore.isPending,
  };
}

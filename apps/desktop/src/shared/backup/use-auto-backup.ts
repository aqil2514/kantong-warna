import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { isTauri } from "@/shared/app-update/is-tauri";
import { runAutoBackup } from "./auto-backup";

export const backupsQueryKey = ["backups"];

let started = false;

/** Dijalankan sekali saat aplikasi dibuka. */
export function useAutoBackup() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (started || !isTauri()) return;
    started = true;
    runAutoBackup()
      .then((created) => {
        if (created) void queryClient.invalidateQueries({ queryKey: backupsQueryKey });
      })
      .catch((error) => {
        toast.error(`Cadangan otomatis gagal: ${error instanceof Error ? error.message : String(error)}`);
      });
  }, [queryClient]);
}

import { useEffect, useRef } from "react";
import { useDatabase } from "@/lib/database";
import { runAutoBackup } from "./service";

/** Dijalankan sekali saat aplikasi dibuka. Kegagalan terlihat dari tanggal cadangan terakhir di layar Cadangan. */
export function AutoBackup() {
  const db = useDatabase();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    runAutoBackup(db).catch((error) => console.warn("Cadangan otomatis gagal", error));
  }, [db]);

  return null;
}

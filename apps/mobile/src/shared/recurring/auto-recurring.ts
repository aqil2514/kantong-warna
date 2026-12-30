import { useSyncExternalStore } from "react";
import type { SQLiteDatabase } from "expo-sqlite";
import { bumpDataVersion } from "@/lib/data-version";
import { deleteTransaction } from "@/shared/transactions/delete-transaction";

import { localDate } from "./recurring-rules";
import { runAutoRules, type AutoRecorded } from "./recurring-store";

export type AutoNotice = { recorded: AutoRecorded[]; errors: string[] };

const EMPTY: AutoNotice = { recorded: [], errors: [] };
let notice = EMPTY;
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;

function publish(next: AutoNotice) {
  notice = next;
  listeners.forEach((listener) => listener());
}

/** Catat jadwal "otomatis" yang jatuh tempo. Dipanggil setiap aplikasi dibuka, setelah sync. */
export function runAutoRecurring(db: SQLiteDatabase): Promise<void> {
  if (running) return running;
  running = runAutoRules(db, localDate())
    .then(({ recorded, touched, errors }) => {
      if (touched.length > 0) bumpDataVersion();
      if (recorded.length > 0 || errors.length > 0) {
        publish({ recorded: [...notice.recorded, ...recorded], errors });
      }
    })
    .catch((error) => publish({ ...notice, errors: [error instanceof Error ? error.message : String(error)] }))
    .finally(() => {
      running = null;
    });
  return running;
}

export const dismissAutoNotice = () => publish(EMPTY);

/** Jadwalnya tetap maju: membatalkan sama dengan melewati jatuh tempo itu. */
export async function undoAutoRecorded(db: SQLiteDatabase): Promise<void> {
  const { recorded } = notice;
  publish(EMPTY);
  for (const item of recorded) await deleteTransaction(db, item.transactionId);
  bumpDataVersion();
}

export function useAutoNotice(): AutoNotice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => notice,
    () => notice
  );
}

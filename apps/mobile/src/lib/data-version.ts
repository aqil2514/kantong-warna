import { useSyncExternalStore } from "react";

// Data diubah dari luar layar yang sedang tampil (mis. jadwal berulang dicatat): naikkan versinya supaya
// useReportQuery memuat ulang tanpa menunggu layar kembali fokus.
let version = 0;
const listeners = new Set<() => void>();

export function bumpDataVersion() {
  version += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useDataVersion = () => useSyncExternalStore(subscribe, () => version, () => version);

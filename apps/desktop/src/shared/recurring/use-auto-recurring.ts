import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { getDb } from "@/lib/db";
import { dependentKeysOf } from "@/lib/query-dependencies";
import { isTauri } from "@/shared/app-update/is-tauri";
import { pushOnWrite } from "@/shared/cloud-sync/push-on-write";
import { useCloudSyncSettings } from "@/shared/cloud-sync/use-cloud-sync-settings";
import { initialPull } from "@/shared/cloud-sync/use-pull-sync/initial-pull";
import { deleteTransaction } from "@/shared/transactions/delete-transaction";

import { localDate } from "./recurring-rules";
import { runAutoRules, type AutoRecorded } from "./recurring-store";

let started = false;

function refresh(queryClient: QueryClient) {
  for (const queryKey of dependentKeysOf("transactions")) void queryClient.invalidateQueries({ queryKey });
}

async function undo(recorded: AutoRecorded[], queryClient: QueryClient) {
  try {
    // Jadwalnya tetap maju: membatalkan sama dengan melewati jatuh tempo itu.
    for (const item of recorded) await deleteTransaction(item.transactionId);
    toast.success("Pencatatan otomatis dibatalkan");
  } catch (error) {
    toast.error(`Gagal membatalkan: ${error instanceof Error ? error.message : String(error)}`);
  }
  refresh(queryClient);
}

async function run(queryClient: QueryClient) {
  const { recorded, touched, errors } = await runAutoRules(await getDb(), localDate());
  for (const item of recorded) await pushOnWrite("transactions", item.transactionId);
  for (const ruleId of touched) await pushOnWrite("recurring_rules", ruleId);
  if (touched.length > 0) refresh(queryClient);
  for (const message of errors) toast.error(message);
  if (recorded.length > 0) {
    toast(`${recorded.length} transaksi berulang dicatat otomatis`, {
      description: [...new Set(recorded.map((item) => item.note))].join(", "),
      duration: Infinity,
      closeButton: true,
      action: { label: "Batalkan", onClick: () => void undo(recorded, queryClient) },
    });
  }
}

/** Sekali saat aplikasi dibuka, setelah data cloud (kalau dipakai) ditarik. */
export function useAutoRecurring() {
  const queryClient = useQueryClient();
  const { data: settings } = useCloudSyncSettings();
  const syncs = settings ? !!settings.enabled && !!settings.workerUrl && !!settings.token : null;

  useEffect(() => {
    if (syncs === null || started || !isTauri()) return;
    started = true;
    (syncs ? initialPull : Promise.resolve())
      .then(() => run(queryClient))
      .catch((error) => {
        toast.error(`Transaksi berulang gagal dicatat: ${error instanceof Error ? error.message : String(error)}`);
      });
  }, [syncs, queryClient]);
}

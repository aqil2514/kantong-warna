import { useDbMutation } from "@/hooks/use-db-mutation";
import { getDb } from "@/lib/db";
import { QUERY_DEPENDENCIES } from "@/lib/query-dependencies";
import { pushDeleteOnWrite, pushOnWrite } from "@/shared/cloud-sync/push-on-write";

import { assignBudget, deleteBudget, saveBudget, type SaveBudgetInput } from "./budget-store";

// Perubahan anggaran juga mengubah transaksi (budget_id), jadi seluruh turunan transaksi ikut disegarkan.
export function useSaveBudget(onSaved: () => void) {
  return useDbMutation({
    mutationFn: async (input: SaveBudgetInput) => {
      const { id, assignedIds } = await saveBudget(await getDb(), input);
      await pushOnWrite("budgets", id);
      for (const transactionId of assignedIds) await pushOnWrite("transactions", transactionId);
    },
    invalidateKey: QUERY_DEPENDENCIES.transactions,
    successMessage: "Anggaran disimpan",
    errorMessage: "Gagal menyimpan anggaran",
    onSuccess: onSaved,
  });
}

export function useDeleteBudget(onDeleted: () => void) {
  return useDbMutation({
    mutationFn: async (id: string) => {
      const { detachedIds } = await deleteBudget(await getDb(), id);
      // Transaksi dulu: kalau anggarannya terhapus duluan di cloud, tidak ada yang salah, tapi urutan ini lebih rapi.
      for (const transactionId of detachedIds) await pushOnWrite("transactions", transactionId);
      await pushDeleteOnWrite("budgets", id, {});
    },
    invalidateKey: QUERY_DEPENDENCIES.transactions,
    successMessage: "Anggaran dihapus",
    errorMessage: "Gagal menghapus anggaran",
    onSuccess: onDeleted,
  });
}

export function useAssignBudget() {
  return useDbMutation({
    mutationFn: async ({ transactionId, budgetId }: { transactionId: string; budgetId: string }) => {
      await assignBudget(await getDb(), transactionId, budgetId);
      await pushOnWrite("transactions", transactionId);
    },
    invalidateKey: QUERY_DEPENDENCIES.transactions,
    successMessage: "Transaksi masuk anggaran",
    errorMessage: "Gagal memasukkan transaksi",
  });
}

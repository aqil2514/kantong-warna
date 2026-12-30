import { useQuery } from "@tanstack/react-query";

import { useDbMutation } from "@/hooks/use-db-mutation";
import { getDb } from "@/lib/db";
import { QUERY_DEPENDENCIES } from "@/lib/query-dependencies";
import { pushDeleteOnWrite, pushOnWrite } from "@/shared/cloud-sync/push-on-write";

import { localDate, type RecurringInput } from "./recurring-rules";
import { deleteRule, loadRules, recordOccurrence, saveRule, setRuleActive, skipOccurrence } from "./recurring-store";
import { recurringQueryKey } from "./query-key";

export function useRecurringRules() {
  return useQuery({
    queryKey: recurringQueryKey,
    queryFn: async () => loadRules(await getDb()),
  });
}

export function useSaveRule(onSaved: () => void) {
  return useDbMutation({
    mutationFn: async (input: RecurringInput) => {
      const id = await saveRule(await getDb(), input, localDate());
      await pushOnWrite("recurring_rules", id);
    },
    invalidateKey: recurringQueryKey,
    successMessage: "Jadwal disimpan",
    errorMessage: "Gagal menyimpan jadwal",
    onSuccess: onSaved,
  });
}

export function useDeleteRule(onDeleted: () => void) {
  return useDbMutation({
    mutationFn: async (id: string) => {
      await deleteRule(await getDb(), id);
      await pushDeleteOnWrite("recurring_rules", id, {});
    },
    invalidateKey: recurringQueryKey,
    successMessage: "Jadwal dihapus",
    errorMessage: "Gagal menghapus jadwal",
    onSuccess: onDeleted,
  });
}

export function useSetRuleActive(onDone: () => void) {
  return useDbMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      await setRuleActive(await getDb(), id, active, localDate());
      await pushOnWrite("recurring_rules", id);
    },
    invalidateKey: recurringQueryKey,
    successMessage: "Jadwal diperbarui",
    errorMessage: "Gagal memperbarui jadwal",
    onSuccess: onDone,
  });
}

export function useRecordOccurrence(onDone: () => void) {
  return useDbMutation({
    mutationFn: async ({ ruleId, date, amount }: { ruleId: string; date: string; amount: number }) => {
      const result = await recordOccurrence(await getDb(), ruleId, date, amount);
      if (!result) return;
      // Transaksi dulu, supaya perangkat lain tidak melihat jadwal maju tanpa transaksinya.
      if (result.created) await pushOnWrite("transactions", result.transactionId);
      await pushOnWrite("recurring_rules", ruleId);
    },
    invalidateKey: QUERY_DEPENDENCIES.transactions,
    successMessage: "Transaksi dicatat",
    errorMessage: "Gagal mencatat",
    onSuccess: onDone,
  });
}

export function useSkipOccurrence(onDone: () => void) {
  return useDbMutation({
    mutationFn: async ({ ruleId, date }: { ruleId: string; date: string }) => {
      if (await skipOccurrence(await getDb(), ruleId, date)) await pushOnWrite("recurring_rules", ruleId);
    },
    invalidateKey: recurringQueryKey,
    successMessage: "Dilewati",
    errorMessage: "Gagal melewati",
    onSuccess: onDone,
  });
}

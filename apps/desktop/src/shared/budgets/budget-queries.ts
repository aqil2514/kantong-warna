import { useQuery } from "@tanstack/react-query";

import { getDb } from "@/lib/db";

import {
  findBackfill,
  loadBudgetOverview,
  loadBudgets,
  loadBudgetTransactions,
  loadUnassigned,
} from "./budget-store";

// Semua query anggaran berawalan "budgets", jadi cukup satu key untuk menyegarkannya.
export const budgetsQueryKey = ["budgets"];

export function useBudgets() {
  return useQuery({
    queryKey: [...budgetsQueryKey, "list"],
    queryFn: async () => loadBudgets(await getDb()),
  });
}

export function useBudgetOverview(month: string) {
  return useQuery({
    queryKey: [...budgetsQueryKey, "overview", month],
    queryFn: async () => loadBudgetOverview(await getDb(), month),
  });
}

export function useUnassigned(month: string) {
  return useQuery({
    queryKey: [...budgetsQueryKey, "unassigned", month],
    queryFn: async () => loadUnassigned(await getDb(), month),
  });
}

export function useBudgetTransactions(budgetId: string, limit: number) {
  return useQuery({
    queryKey: [...budgetsQueryKey, "transactions", budgetId, limit],
    queryFn: async () => loadBudgetTransactions(await getDb(), budgetId, limit),
  });
}

/** Berapa transaksi bulan itu yang akan ikut masuk, untuk ditampilkan sebelum disimpan. */
export function useBackfillPreview(input: { id?: string; categoryIds: string[]; month: string }) {
  return useQuery({
    queryKey: [...budgetsQueryKey, "backfill", input.id ?? null, input.categoryIds.join(","), input.month],
    queryFn: async () => findBackfill(await getDb(), input),
  });
}

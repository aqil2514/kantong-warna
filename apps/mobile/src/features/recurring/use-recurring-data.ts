import { useCallback } from "react";
import { useDatabase } from "@/lib/database";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import type { RecurringRule, RecurringType } from "@/shared/recurring/recurring-rules";
import { loadRules } from "@/shared/recurring/recurring-store";
import { formatCurrency } from "@/lib/utils";

export type RecurringData = {
  rules: RecurringRule[];
  accounts: { id: string; name: string; account_type: string; is_active: number }[];
};

const EMPTY: RecurringData = { rules: [], accounts: [] };

export function useRecurringData() {
  const db = useDatabase();
  const fetcher = useCallback(async (): Promise<RecurringData> => {
    const [rules, accounts] = await Promise.all([
      loadRules(db),
      db.getAllAsync<RecurringData["accounts"][number]>(
        "SELECT id, name, account_type, is_active FROM accounts ORDER BY name COLLATE NOCASE"
      ),
    ]);
    return { rules, accounts };
  }, [db]);

  return useReportQuery("recurring", fetcher, EMPTY);
}

export function signedAmount(type: RecurringType, amount: number): string {
  const sign = type === "income" ? "+" : type === "expense" ? "−" : "";
  return `${sign}${formatCurrency(amount)}`;
}

export const AMOUNT_CLASS: Record<RecurringType, string> = {
  income: "text-emerald-700",
  expense: "text-red-700",
  transfer: "text-navy",
};

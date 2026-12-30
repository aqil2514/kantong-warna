import { formatCurrency } from "@/lib/format-currency";

import type { RecurringType } from "./recurring-rules";

export function signedAmount(type: RecurringType, amount: number): string {
  const sign = type === "income" ? "+" : type === "expense" ? "−" : "";
  return `${sign}${formatCurrency(amount, "IDR")}`;
}

export const AMOUNT_COLOR: Record<RecurringType, string> = {
  income: "text-income",
  expense: "text-expense",
  transfer: "text-navy",
};

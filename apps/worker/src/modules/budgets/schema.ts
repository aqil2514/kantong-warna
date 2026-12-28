import { isValidUpdatedAt } from "../../shared/lww";
import type { BudgetKind } from "./budget-rules";

// Payload POST /budgets/push: upsert-by-id, batas dan kategori bawaan diganti seluruhnya (pola category-periods).
// `id` anak juga berasal dari pengirim.
export type BudgetPayload = {
  id: string;
  name: string;
  kind: BudgetKind;
  categoryIds: { id: string; categoryId: string }[];
  limits: { id: string; month: string; amount: number; oneMonth: boolean }[];
  updatedAt?: string;
};

const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0;

function isEntry(value: unknown, check: (v: Record<string, unknown>) => boolean): boolean {
  return typeof value === "object" && value !== null && isText((value as { id?: unknown }).id) && check(value as Record<string, unknown>);
}

export function isBudgetPayload(value: unknown): value is BudgetPayload {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    isText(v.id) &&
    typeof v.name === "string" &&
    v.name.trim().length > 0 &&
    (v.kind === "monthly" || v.kind === "once") &&
    Array.isArray(v.categoryIds) &&
    v.categoryIds.every((entry) => isEntry(entry, (e) => isText(e.categoryId))) &&
    Array.isArray(v.limits) &&
    v.limits.every((entry) =>
      isEntry(
        entry,
        (e) =>
          typeof e.month === "string" &&
          /^\d{4}-\d{2}$/.test(e.month) &&
          typeof e.amount === "number" &&
          e.amount > 0 &&
          typeof e.oneMonth === "boolean"
      )
    ) &&
    (v.updatedAt === undefined || isValidUpdatedAt(v.updatedAt))
  );
}

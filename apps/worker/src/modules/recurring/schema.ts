import { isValidUpdatedAt } from "../../shared/lww";

// Payload POST /recurring/push: upsert-by-id, seluruh isi jadwal diganti.
export type RecurringPayload = {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: number;
  note: string;
  accountId: string;
  transferAccountId: string | null;
  categoryId: string | null;
  budgetMode: "auto" | "manual";
  budgetId: string | null;
  frequency: "weekly" | "monthly" | "yearly";
  startDate: string;
  endDate: string | null;
  nextDate: string;
  mode: "ask" | "auto";
  active: boolean;
  updatedAt?: string;
};

const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0;
const isOptionalText = (value: unknown) => value === null || isText(value);
const isDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const oneOf = (value: unknown, options: string[]) => typeof value === "string" && options.includes(value);

export function isRecurringPayload(value: unknown): value is RecurringPayload {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    isText(v.id) &&
    oneOf(v.type, ["income", "expense", "transfer"]) &&
    typeof v.amount === "number" &&
    v.amount > 0 &&
    typeof v.note === "string" &&
    isText(v.accountId) &&
    isOptionalText(v.transferAccountId) &&
    isOptionalText(v.categoryId) &&
    oneOf(v.budgetMode, ["auto", "manual"]) &&
    isOptionalText(v.budgetId) &&
    oneOf(v.frequency, ["weekly", "monthly", "yearly"]) &&
    isDate(v.startDate) &&
    (v.endDate === null || isDate(v.endDate)) &&
    isDate(v.nextDate) &&
    oneOf(v.mode, ["ask", "auto"]) &&
    typeof v.active === "boolean" &&
    (v.updatedAt === undefined || isValidUpdatedAt(v.updatedAt))
  );
}

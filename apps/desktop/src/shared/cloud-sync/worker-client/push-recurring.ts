import type { CloudSyncCredentials } from "./types";
import { pushUpsert } from "./push-upsert";

export type PushRecurringPayload = {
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

export function pushRecurring(creds: CloudSyncCredentials, payload: PushRecurringPayload) {
  return pushUpsert(creds, "/recurring/push", payload);
}

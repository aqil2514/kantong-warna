import type { CloudSyncCredentials } from "./types";
import { pushUpsert } from "./push-upsert";

export type PushBudgetPayload = {
  id: string;
  name: string;
  kind: "monthly" | "once";
  categoryIds: Array<{ id: string; categoryId: string }>;
  limits: Array<{ id: string; month: string; amount: number; oneMonth: boolean }>;
  updatedAt?: string;
};

export function pushBudget(creds: CloudSyncCredentials, payload: PushBudgetPayload) {
  return pushUpsert(creds, "/budgets/push", payload);
}

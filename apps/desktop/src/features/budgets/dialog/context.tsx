"use client";

import { createDialogQueryContext } from "@/provider/dialog-query-state";

export type BudgetsDialogType = "create" | "edit" | "unassigned";

const { DialogProvider, useDialog } = createDialogQueryContext<BudgetsDialogType>();

export { DialogProvider as BudgetsDialogProvider };
export { useDialog as useBudgetsDialog };

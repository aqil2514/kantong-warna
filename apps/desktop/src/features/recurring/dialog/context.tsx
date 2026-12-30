"use client";

import { createDialogQueryContext } from "@/provider/dialog-query-state";

export type RecurringDialogType = "create" | "edit";

const { DialogProvider, useDialog } = createDialogQueryContext<RecurringDialogType>();

export { DialogProvider as RecurringDialogProvider };
export { useDialog as useRecurringDialog };

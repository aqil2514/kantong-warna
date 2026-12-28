"use client";

import { useBudgetsDialog } from "./context";
import { CreateBudgetDialog, EditBudgetDialog } from "./budget";
import { UnassignedDialog } from "./unassigned";

/** Hanya dialog yang aktif yang dipasang, jadi isian form selalu mulai baru. */
export function BudgetsDialogs() {
  const { dialog } = useBudgetsDialog();

  switch (dialog?.type) {
    case "create":
      return <CreateBudgetDialog />;
    case "edit":
      return <EditBudgetDialog />;
    case "unassigned":
      return <UnassignedDialog />;
    default:
      return null;
  }
}

export { BudgetsDialogProvider, useBudgetsDialog } from "./context";

"use client";

import { useState } from "react";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBudgets } from "@/shared/budgets/budget-queries";
import { useDeleteBudget, useSaveBudget } from "@/shared/budgets/use-budget-mutations";

import { useMonth } from "../shared/use-month";
import { BudgetForm } from "./budget-form";
import { useBudgetsDialog } from "./context";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const { closeDialog } = useBudgetsDialog();
  return (
    <Dialog open onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg!">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function CreateBudgetDialog() {
  const { closeDialog } = useBudgetsDialog();
  const [month] = useMonth();
  const { data: budgets } = useBudgets();
  const save = useSaveBudget(closeDialog);

  return (
    <Shell title="Buat anggaran">
      {budgets && <BudgetForm budgets={budgets} month={month} isPending={save.isPending} onSubmit={save.mutate} onCancel={closeDialog} />}
    </Shell>
  );
}

export function EditBudgetDialog() {
  const { dialog, closeDialog } = useBudgetsDialog();
  const [month] = useMonth();
  const { data: budgets } = useBudgets();
  const save = useSaveBudget(closeDialog);
  const remove = useDeleteBudget(closeDialog);
  const [confirming, setConfirming] = useState(false);
  const budget = budgets?.find((item) => item.id === dialog?.dataId);

  return (
    <Shell title="Ubah anggaran">
      {budgets && budget && (
        <BudgetForm
          budgets={budgets}
          budget={budget}
          month={month}
          isPending={save.isPending || remove.isPending}
          onSubmit={save.mutate}
          onCancel={closeDialog}
          onDelete={() => setConfirming(true)}
        />
      )}
      {budgets && !budget && <p className="text-muted-foreground text-sm">Anggaran ini sudah tidak ada.</p>}
      {budget && (
        <ConfirmDeleteDialog
          open={confirming}
          onOpenChange={setConfirming}
          onConfirm={() => remove.mutate(budget.id)}
          isPending={remove.isPending}
          title={`Hapus anggaran ${budget.name}?`}
          description="Transaksinya tetap ada, jadi tanpa anggaran."
        />
      )}
    </Shell>
  );
}

"use client";

import { useState } from "react";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDeleteRule, useRecurringRules, useSaveRule, useSetRuleActive } from "@/shared/recurring/use-recurring";

import { useRecurringDialog } from "./context";
import { RecurringForm } from "./form";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const { closeDialog } = useRecurringDialog();
  return (
    <Dialog open onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl!">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function CreateRuleDialog() {
  const { closeDialog } = useRecurringDialog();
  const save = useSaveRule(closeDialog);

  return (
    <Shell title="Tambah jadwal">
      <RecurringForm isPending={save.isPending} onSubmit={save.mutate} onCancel={closeDialog} />
    </Shell>
  );
}

function EditRuleDialog() {
  const { dialog, closeDialog } = useRecurringDialog();
  const { data: rules } = useRecurringRules();
  const save = useSaveRule(closeDialog);
  const remove = useDeleteRule(closeDialog);
  const toggle = useSetRuleActive(closeDialog);
  const [confirming, setConfirming] = useState(false);
  const rule = rules?.find((item) => item.id === dialog?.dataId);

  return (
    <Shell title="Ubah jadwal">
      {rule && (
        <RecurringForm
          rule={rule}
          isPending={save.isPending || remove.isPending || toggle.isPending}
          onSubmit={save.mutate}
          onCancel={closeDialog}
          onDelete={() => setConfirming(true)}
          onToggle={() => toggle.mutate({ id: rule.id, active: !rule.active })}
        />
      )}
      {rules && !rule && <p className="text-muted-foreground text-sm">Jadwal ini sudah tidak ada.</p>}
      {rule && (
        <ConfirmDeleteDialog
          open={confirming}
          onOpenChange={setConfirming}
          onConfirm={() => remove.mutate(rule.id)}
          isPending={remove.isPending}
          title={`Hapus jadwal ${rule.note}?`}
          description="Transaksi yang sudah tercatat tetap ada."
        />
      )}
    </Shell>
  );
}

/** Hanya dialog yang aktif yang dipasang, jadi isian form selalu mulai baru. */
export function RecurringDialogs() {
  const { dialog } = useRecurringDialog();

  if (dialog?.type === "create") return <CreateRuleDialog />;
  if (dialog?.type === "edit") return <EditRuleDialog />;
  return null;
}

export { RecurringDialogProvider, useRecurringDialog } from "./context";

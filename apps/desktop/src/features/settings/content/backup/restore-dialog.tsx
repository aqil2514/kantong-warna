"use client";

import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import type { BackupInspection } from "@/shared/backup/types";
import { COUNT_LABELS, describeBackup, formatBackupTime } from "./format-backup";

export function RestoreDialog({
  inspection,
  isRestoring,
  onCancel,
  onConfirm,
}: {
  inspection: BackupInspection | null;
  isRestoring: boolean;
  onCancel: () => void;
  onConfirm: (path: string) => void;
}) {
  return (
    <AlertDialog open={!!inspection} onOpenChange={(open) => !open && !isRestoring && onCancel()}>
      <AlertDialogContent>
        {inspection && (
          <RestoreBody key={inspection.backup.path} inspection={inspection} isRestoring={isRestoring} onConfirm={onConfirm} />
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RestoreBody({
  inspection: { backup, current },
  isRestoring,
  onConfirm,
}: {
  inspection: BackupInspection;
  isRestoring: boolean;
  onConfirm: (path: string) => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Pulihkan cadangan ini?</AlertDialogTitle>
        <AlertDialogDescription>
          {formatBackupTime(backup.createdAt)} · {describeBackup(backup)}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <table className="w-full text-sm">
        <thead className="text-muted-foreground text-xs">
          <tr>
            <th className="text-left font-bold">Isi</th>
            <th className="text-right font-bold">Sekarang</th>
            <th className="text-right font-bold">Di cadangan</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {COUNT_LABELS.map(([key, label]) => (
            <tr key={key}>
              <td className="py-1.5">{label}</td>
              <td className="text-muted-foreground py-1.5 text-right">{current[key]}</td>
              <td className="py-1.5 text-right font-bold">{backup.counts[key]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p role="note" className="bg-accent rounded-xl px-3 py-2 text-[13px]">
        Data sekarang diganti seluruhnya, dan disimpan dulu sebagai cadangan. Cloud sync dimatikan supaya data lama
        tidak tertimpa data cloud.
      </p>
      <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
        <Checkbox className="size-5" checked={acknowledged} onCheckedChange={(checked) => setAcknowledged(checked === true)} />
        Saya paham data sekarang akan diganti
      </label>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isRestoring}>Batal</AlertDialogCancel>
        <AlertDialogAction variant="destructive" disabled={isRestoring || !acknowledged} onClick={() => onConfirm(backup.path)}>
          {isRestoring ? "Memulihkan..." : "Ya, pulihkan"}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

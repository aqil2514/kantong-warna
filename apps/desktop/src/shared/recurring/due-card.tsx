"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import CurrencyInput from "react-currency-input-field";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAccounts } from "@/hooks/resources";
import { cn } from "@/lib/utils";
import { BudgetTile } from "@/shared/budgets/budget-tile";

import { AMOUNT_COLOR, signedAmount } from "./format";
import { dueItems, dueLabel, localDate, shortDate, type DueItem } from "./recurring-rules";
import { useRecordOccurrence, useRecurringRules, useSkipOccurrence } from "./use-recurring";

/** Jatuh tempo yang menunggu dicatat. Dipakai di Beranda dan halaman Berulang; kosong = tidak tampil. */
export function DueCard() {
  const { data: rules } = useRecurringRules();
  const { data: accounts } = useAccounts();
  const [confirming, setConfirming] = useState<DueItem | null>(null);
  const skip = useSkipOccurrence(() => {});
  const today = localDate();
  const items = dueItems(rules ?? [], today);
  const accountName = (id: string | null) => accounts?.find((account) => String(account.id) === id)?.name ?? "?";

  if (items.length === 0) return null;

  return (
    <Card className="border-sun gap-1 rounded-3xl border-2 px-5 py-4">
      <h2 className="font-extrabold">Menunggu dicatat ({items.length})</h2>
      <ul className="divide-y">
        {items.map((item) => {
          const { rule, date, more } = item;
          return (
            <li key={rule.id} className="flex flex-wrap items-center gap-3 py-3">
              <BudgetTile id={rule.id} name={rule.note} className="size-10 rounded-2xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{rule.note}</p>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-bold",
                    date < today ? "bg-expense/10 text-expense" : "bg-sun/20 text-foreground"
                  )}
                >
                  {dueLabel(date, today)}
                  {more > 0 && ` · ${more} lagi menyusul`}
                </span>
              </div>
              <div className="text-right">
                <p className={cn("font-extrabold tabular-nums", AMOUNT_COLOR[rule.type])}>{signedAmount(rule.type, rule.amount)}</p>
                <p className="text-muted-foreground text-xs">
                  {accountName(rule.accountId)}
                  {rule.type === "transfer" && ` → ${accountName(rule.transferAccountId)}`}
                </p>
              </div>
              <div className="ml-auto flex gap-1">
                <Button variant="ghost" size="sm" disabled={skip.isPending} onClick={() => skip.mutate({ ruleId: rule.id, date })}>
                  Lewati
                </Button>
                <Button size="sm" onClick={() => setConfirming(item)}>
                  <Check />
                  Catat
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {confirming && <ConfirmDialog item={confirming} today={today} onClose={() => setConfirming(null)} />}
    </Card>
  );
}

function ConfirmDialog({ item, today, onClose }: { item: DueItem; today: string; onClose: () => void }) {
  const { rule, date } = item;
  const [amount, setAmount] = useState(rule.amount);
  const record = useRecordOccurrence(onClose);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md!">
        <DialogHeader>
          <DialogTitle>Catat {rule.note}?</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            record.mutate({ ruleId: rule.id, date, amount });
          }}
        >
          <label className="bg-secondary block space-y-1 rounded-2xl px-4 py-3 text-center">
            <span className="text-muted-foreground text-xs font-bold">Nominal kali ini</span>
            <CurrencyInput
              autoFocus
              value={amount || ""}
              onValueChange={(value: string | undefined) => setAmount(value ? parseFloat(value) : 0)}
              prefix="Rp "
              decimalsLimit={0}
              groupSeparator="."
              decimalSeparator=","
              className={cn("w-full bg-transparent text-center text-3xl font-extrabold outline-none", AMOUNT_COLOR[rule.type])}
            />
            {amount !== rule.amount && (
              <span className="text-muted-foreground block text-xs">Biasanya {signedAmount(rule.type, rule.amount)}</span>
            )}
          </label>
          <p className="text-muted-foreground text-center text-sm">Dicatat pada tanggal {shortDate(date, today)}.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={record.isPending || !(amount > 0)}>
              {record.isPending ? "Mencatat..." : "Catat"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

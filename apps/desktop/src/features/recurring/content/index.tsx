"use client";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/format-currency";
import { cn } from "@/lib/utils";
import { BudgetTile } from "@/shared/budgets/budget-tile";
import { DueCard } from "@/shared/recurring/due-card";
import { AMOUNT_COLOR, signedAmount } from "@/shared/recurring/format";
import {
  describeFrequency,
  dueDates,
  isFinished,
  localDate,
  shortDate,
  sortByNext,
  summarizeMonth,
  type RecurringRule,
} from "@/shared/recurring/recurring-rules";
import { useRecurringRules } from "@/shared/recurring/use-recurring";

import { useRecurringDialog } from "../dialog/context";

function Hero({ rules, today }: { rules: RecurringRule[]; today: string }) {
  const { income, expense, unpaid } = summarizeMonth(rules, today.slice(0, 7));
  const item = (label: string, value: number, color: string) => (
    <div className="min-w-40">
      <p className="text-[13px] text-white/70">{label}</p>
      <p className={cn("text-xl font-extrabold", color)}>{formatCurrency(value, "IDR")}</p>
    </div>
  );

  return (
    <div className="bg-navy flex flex-wrap items-center gap-x-10 gap-y-4 rounded-3xl px-6 py-5 text-white">
      <div className="min-w-60">
        <p className="text-[13px] text-white/70">Sisa setelah semua yang tetap</p>
        <p className="text-3xl font-extrabold sm:text-4xl">{formatCurrency(income - expense, "IDR")}</p>
        <p className="text-xs text-white/70">bulan ini, belum termasuk transfer</p>
      </div>
      {item("Masuk tetap", income, "text-[#9ff0cf]")}
      {item("Keluar tetap", expense, "text-[#ffb8a3]")}
      {item("Belum dicatat bulan ini", unpaid, "")}
    </div>
  );
}

function status(rule: RecurringRule, today: string): string {
  if (isFinished(rule)) return "selesai";
  if (!rule.active) return "dijeda";
  return shortDate(rule.nextDate, today);
}

export function RecurringContent() {
  const { data: rules, isLoading, error } = useRecurringRules();
  const { openDialog } = useRecurringDialog();
  const today = localDate();

  if (isLoading) return <Skeleton className="h-40 rounded-3xl" />;
  if (error || !rules) return <p className="text-destructive text-sm">Gagal memuat jadwal.</p>;

  if (rules.length === 0) {
    return (
      <Card className="rounded-3xl px-6 py-10 text-center">
        <p className="font-bold">Belum ada jadwal</p>
        <p className="text-muted-foreground text-sm">
          Tambahkan gaji, listrik, atau langganan sekali saja. Saat jatuh tempo tinggal dicatat.
        </p>
      </Card>
    );
  }

  const hasDue = rules.some((rule) => dueDates(rule, today).length > 0);

  return (
    <>
      <Hero rules={rules} today={today} />
      <div className={cn("grid items-start gap-4", hasDue && "lg:grid-cols-[1.3fr_1fr]")}>
        <DueCard />
        <Card className="gap-1 rounded-3xl px-5 py-4">
          <h2 className="font-extrabold">Semua jadwal</h2>
          <ul className="divide-y">
            {sortByNext(rules).map((rule) => (
              <li key={rule.id}>
                <button
                  type="button"
                  onClick={() => openDialog("edit", rule.id)}
                  className={cn(
                    "hover:bg-secondary flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left",
                    (!rule.active || isFinished(rule)) && "opacity-60"
                  )}
                >
                  <BudgetTile id={rule.id} name={rule.note} className="size-9 rounded-xl text-sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{rule.note}</span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {describeFrequency(rule)} · {status(rule, today)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-bold",
                      rule.mode === "auto" ? "bg-income/10 text-income" : "bg-secondary"
                    )}
                  >
                    {rule.mode === "auto" ? "otomatis" : "tanya dulu"}
                  </span>
                  <span className={cn("font-extrabold tabular-nums", AMOUNT_COLOR[rule.type])}>
                    {signedAmount(rule.type, rule.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

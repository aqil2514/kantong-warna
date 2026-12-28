"use client";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBudgetOverview } from "@/shared/budgets/budget-queries";

import { useMonth } from "../shared/use-month";
import { BudgetCard } from "./budget-card";
import { BudgetsHero } from "./hero";

export function BudgetsContent() {
  const [month] = useMonth();
  const { data, isLoading, error } = useBudgetOverview(month);

  if (isLoading) return <Skeleton className="h-40 rounded-3xl" />;
  if (error || !data) return <p className="text-destructive text-sm">Gagal memuat anggaran.</p>;

  if (data.items.length === 0) {
    return (
      <Card className="rounded-3xl px-6 py-10 text-center">
        <p className="font-bold">Belum ada anggaran</p>
        <p className="text-muted-foreground text-sm">
          Buat anggaran pertama, misalnya "Makan bulanan", lalu pilih kategori bawaannya supaya terisi otomatis.
        </p>
      </Card>
    );
  }

  const monthly = data.items.filter((item) => item.budget.kind === "monthly");
  const once = data.items.filter((item) => item.budget.kind === "once");

  return (
    <>
      <BudgetsHero month={month} overview={data} />
      {monthly.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-extrabold">Tiap bulan</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {monthly.map((item) => (
              <BudgetCard key={item.budget.id} item={item} month={month} />
            ))}
          </div>
        </section>
      )}
      {once.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-extrabold">
            Sekali pakai <span className="text-muted-foreground font-semibold">· tidak diulang tiap bulan</span>
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {once.map((item) => (
              <BudgetCard key={item.budget.id} item={item} month={month} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

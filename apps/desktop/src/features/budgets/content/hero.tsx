"use client";

import { formatCurrency } from "@/lib/format-currency";
import type { BudgetOverview } from "@/shared/budgets/budget-store";
import { summarizeMonthly } from "@/shared/budgets/budget-view";

import { useBudgetsDialog } from "../dialog";

export function BudgetsHero({ month, overview }: { month: string; overview: BudgetOverview }) {
  const { openDialog } = useBudgetsDialog();
  const { count, limit, spent, remaining, percent } = summarizeMonthly(overview.items);
  const { unassigned } = overview;
  if (count === 0 && unassigned.count === 0) return null;

  return (
    <div className="bg-navy flex flex-wrap items-center gap-6 rounded-3xl px-6 py-5 text-white">
      {count > 0 && (
        <>
          <div
            role="img"
            aria-label={`${percent}% anggaran bulanan terpakai`}
            className="flex size-28 shrink-0 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(${remaining < 0 ? "#ff8a75" : "#a996ff"} ${Math.min(percent, 100) * 3.6}deg, rgb(255 255 255 / 0.15) 0)`,
            }}
          >
            <span className="bg-navy flex size-22 items-center justify-center rounded-full text-xl font-extrabold">{percent}%</span>
          </div>
          <div className="flex-[2_1_240px]">
            <p className="text-[13px] text-white/80">{remaining < 0 ? "Anggaran bulanan lewat" : "Sisa anggaran bulanan"}</p>
            <p className="text-3xl font-extrabold sm:text-4xl">{formatCurrency(Math.abs(remaining), "IDR")}</p>
            <p className="text-sm text-white/80">
              Terpakai {formatCurrency(spent, "IDR")} dari {formatCurrency(limit, "IDR")}
            </p>
          </div>
        </>
      )}
      {unassigned.count > 0 && (
        <div className="ml-auto flex flex-[1_1_260px] items-center justify-between gap-4 rounded-2xl bg-white/10 px-4 py-3 sm:max-w-sm">
          <div>
            <p className="text-sm font-bold">Belum masuk anggaran</p>
            <p className="text-[13px] text-white/70">{unassigned.count} transaksi bulan ini</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold">{formatCurrency(unassigned.total, "IDR")}</p>
            <button type="button" className="text-[13px] font-bold text-[#7ee2c4] hover:underline" onClick={() => openDialog("unassigned", month)}>
              Lihat dan isi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

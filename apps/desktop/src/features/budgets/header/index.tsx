"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { monthLabel, shiftMonth } from "@/shared/budgets/budget-view";

import { useBudgetsDialog } from "../dialog";
import { useMonth } from "../shared/use-month";

export function BudgetsHeader() {
  const { openDialog } = useBudgetsDialog();
  const [month, setMonth] = useMonth();

  return (
    <PageHeader
      title="Anggaran"
      description="Tiap anggaran punya nama dan batas sendiri"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-card flex items-center gap-1 rounded-full border p-1">
            <Button variant="ghost" size="icon-sm" aria-label="Bulan sebelumnya" onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft />
            </Button>
            <span className="min-w-32 text-center text-sm font-bold">{monthLabel(month)}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Bulan berikutnya" onClick={() => setMonth(shiftMonth(month, 1))}>
              <ChevronRight />
            </Button>
          </div>
          <Button onClick={() => openDialog("create")}>
            <Plus />
            Buat anggaran
          </Button>
        </div>
      }
    />
  );
}

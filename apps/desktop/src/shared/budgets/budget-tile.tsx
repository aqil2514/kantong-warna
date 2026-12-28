import { cn } from "@/lib/utils";

import { budgetColor, budgetGlyph } from "./budget-view";

export function BudgetTile({ id, name, className }: { id: string; name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white", className)}
      style={{ backgroundColor: budgetColor(id) }}
    >
      {budgetGlyph(name)}
    </span>
  );
}

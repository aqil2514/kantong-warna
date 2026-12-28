"use client";

import { parseAsString, useQueryState } from "nuqs";

import { currentMonth } from "@/shared/budgets/budget-view";

/** Bulan yang sedang dilihat, disimpan di URL supaya header, isi, dan dialog memakai bulan yang sama. */
export function useMonth() {
  const [month, setMonth] = useQueryState("month", parseAsString);
  return [month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : currentMonth(), setMonth] as const;
}

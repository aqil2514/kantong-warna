import { describe, expect, it } from "vitest";

import {
  budgetColor,
  budgetGlyph,
  formatShort,
  monthLabel,
  remainingLabel,
  shiftMonth,
  summarizeMonthly,
  todayPercent,
} from "./budget-view";

describe("formatShort", () => {
  it("menyingkat ribuan dan jutaan", () => {
    expect(formatShort(0)).toBe("0");
    expect(formatShort(500)).toBe("500");
    expect(formatShort(1500)).toBe("1,5rb");
    expect(formatShort(31_000)).toBe("31rb");
    expect(formatShort(560_400)).toBe("560rb");
    expect(formatShort(1_500_000)).toBe("1,5 jt");
    expect(formatShort(1_550_000)).toBe("1,55 jt");
    expect(formatShort(3_000_000)).toBe("3 jt");
    expect(formatShort(999_999)).toBe("1 jt");
  });

  it("sisa minus ditulis sebagai lewat", () => {
    expect(remainingLabel(560_000)).toBe("Sisa 560rb");
    expect(remainingLabel(0)).toBe("Sisa 0");
    expect(remainingLabel(-31_000)).toBe("Lewat 31rb");
  });
});

describe("bulan", () => {
  it("menggeser dan menamai bulan", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthLabel("2026-12")).toBe("Desember 2026");
  });

  it("penanda hari ini hanya di bulan berjalan", () => {
    expect(todayPercent("2026-12", new Date(2026, 11, 31))).toBe(100);
    expect(todayPercent("2026-11", new Date(2026, 10, 15))).toBe(50);
    expect(todayPercent("2026-10", new Date(2026, 10, 15))).toBeNull();
  });
});

describe("ringkasan", () => {
  it("hanya menjumlah anggaran tiap bulan", () => {
    const item = (kind: "monthly" | "once", limit: number, spent: number) => ({ budget: { kind }, limit, spent });
    expect(summarizeMonthly([item("monthly", 1000, 600), item("monthly", 1000, 500), item("once", 9000, 9000)])).toEqual({
      count: 2,
      limit: 2000,
      spent: 1100,
      remaining: 900,
      percent: 55,
    });
    expect(summarizeMonthly([])).toEqual({ count: 0, limit: 0, spent: 0, remaining: 0, percent: 0 });
  });

  it("ubin memakai emoji di depan nama atau huruf pertama, warnanya tetap per anggaran", () => {
    expect(budgetGlyph("🍜 Makan")).toBe("🍜");
    expect(budgetGlyph("rumah tangga")).toBe("R");
    expect(budgetColor("abc")).toBe(budgetColor("abc"));
  });
});

import { describe, expect, it } from "vitest";

import {
  checkRecurringRules,
  dueDates,
  dueItems,
  dueLabel,
  describeFrequency,
  firstOnOrAfter,
  isFinished,
  nextDateAfterResume,
  nextDateAfterSave,
  occurrenceAfter,
  occurrenceAt,
  occurrenceId,
  summarizeMonth,
  type RecurringInput,
  type RecurringRule,
} from "./recurring-rules";

const base: RecurringRule = {
  id: "rule-1",
  type: "expense",
  amount: 250_000,
  note: "WiFi",
  accountId: "acc-1",
  transferAccountId: null,
  categoryId: null,
  budgetMode: "auto",
  budgetId: null,
  frequency: "monthly",
  startDate: "2026-12-25",
  endDate: null,
  nextDate: "2026-12-25",
  mode: "ask",
  active: true,
};

const rule = (overrides: Partial<RecurringRule>): RecurringRule => ({ ...base, ...overrides });

describe("jatuh tempo", () => {
  it("tanggal 31 jatuh di hari terakhir bulan pendek lalu kembali ke 31", () => {
    expect(occurrenceAt("2027-01-31", "monthly", 1)).toBe("2027-02-28");
    expect(occurrenceAt("2027-01-31", "monthly", 2)).toBe("2027-03-31");
    expect(occurrenceAfter("2027-01-31", "monthly", "2027-02-28")).toBe("2027-03-31");
  });

  it("29 Februari tahunan jatuh di 28 pada tahun biasa", () => {
    expect(occurrenceAt("2028-02-29", "yearly", 1)).toBe("2029-02-28");
    expect(occurrenceAt("2028-02-29", "yearly", 4)).toBe("2032-02-29");
  });

  it("mingguan dan lompat ke tanggal tertentu", () => {
    expect(occurrenceAt("2026-12-28", "weekly", 1)).toBe("2027-01-04");
    expect(firstOnOrAfter("2026-12-28", "weekly", "2027-01-05")).toBe("2027-01-11");
    expect(firstOnOrAfter("2026-12-25", "monthly", "2027-03-25")).toBe("2027-03-25");
    expect(firstOnOrAfter("2026-12-25", "monthly", "2027-03-26")).toBe("2027-04-25");
    expect(firstOnOrAfter("2026-12-25", "monthly", "2026-01-01")).toBe("2026-12-25");
  });

  it("yang terlewat muncul semua, tertua dulu", () => {
    expect(dueDates(base, "2027-02-25")).toEqual(["2026-12-25", "2027-01-25", "2027-02-25"]);
    expect(dueItems([base], "2027-02-25")).toEqual([{ rule: base, date: "2026-12-25", more: 2 }]);
    expect(dueDates(base, "2026-12-24")).toEqual([]);
  });

  it("berhenti di tanggal selesai dan saat dijeda", () => {
    const ended = rule({ endDate: "2027-01-31" });
    expect(dueDates(ended, "2027-06-01")).toEqual(["2026-12-25", "2027-01-25"]);
    expect(isFinished(rule({ endDate: "2027-01-31", nextDate: "2027-02-25" }))).toBe(true);
    expect(dueDates(rule({ active: false }), "2027-06-01")).toEqual([]);
  });

  it("melanjutkan jadwal tidak menagih masa jeda", () => {
    expect(nextDateAfterResume(base, "2027-03-01")).toBe("2027-03-25");
    expect(nextDateAfterResume(rule({ nextDate: "2027-05-25" }), "2027-03-01")).toBe("2027-05-25");
  });
});

describe("simpan jadwal", () => {
  const input: RecurringInput = { ...base };

  it("ubah nominal tidak membuang yang menunggu, ubah tanggal menghitung ulang", () => {
    expect(nextDateAfterSave(base, { ...input, amount: 1 }, "2027-02-01")).toBe("2026-12-25");
    expect(nextDateAfterSave(base, { ...input, startDate: "2026-12-05" }, "2027-02-01")).toBe("2027-02-05");
    expect(nextDateAfterSave(undefined, input, "2026-12-01")).toBe("2026-12-25");
  });

  it("memeriksa isian", () => {
    expect(checkRecurringRules(input, undefined, "2026-12-25")).toBeNull();
    expect(checkRecurringRules({ ...input, amount: 0 }, undefined, "2026-12-25")).toBe("Nominal harus lebih dari 0");
    expect(checkRecurringRules(input, undefined, "2026-12-26")).toBe("Tanggal pertama tidak boleh sebelum hari ini");
    expect(checkRecurringRules(input, base, "2027-05-01")).toBeNull();
    expect(checkRecurringRules({ ...input, type: "transfer" }, undefined, "2026-12-25")).toBe("Akun tujuan wajib dipilih");
    expect(checkRecurringRules({ ...input, endDate: "2026-12-01" }, undefined, "2026-12-01")).toBe(
      "Tanggal selesai harus setelah tanggal pertama"
    );
  });
});

describe("tampilan dan ringkasan", () => {
  it("id transaksi sama untuk jadwal dan tanggal yang sama", () => {
    const id = occurrenceId("rule-1", "2026-12-25");
    expect(id).toBe(occurrenceId("rule-1", "2026-12-25"));
    expect(id).not.toBe(occurrenceId("rule-1", "2027-01-25"));
    expect(id).not.toBe(occurrenceId("rule-2", "2026-12-25"));
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("menghitung tetap per bulan", () => {
    const rules = [
      rule({ id: "a", type: "income", amount: 4_500_000 }),
      rule({ id: "b", nextDate: "2027-01-25" }),
      rule({ id: "c", frequency: "weekly", amount: 25_000, startDate: "2026-12-07", nextDate: "2026-12-28" }),
      rule({ id: "d", type: "transfer", transferAccountId: "acc-2" }),
    ];
    expect(summarizeMonth(rules, "2026-12")).toEqual({ income: 4_500_000, expense: 350_000, unpaid: 25_000 });
  });

  it("label", () => {
    expect(describeFrequency(base)).toBe("Tiap tanggal 25");
    expect(describeFrequency(rule({ frequency: "weekly", startDate: "2026-12-28" }))).toBe("Tiap Senin");
    expect(dueLabel("2026-12-20", "2026-12-25")).toBe("lewat 5 hari");
    expect(dueLabel("2026-12-26", "2026-12-25")).toBe("besok");
    expect(dueLabel("2027-01-05", "2026-12-25")).toBe("5 Jan 2027");
  });
});

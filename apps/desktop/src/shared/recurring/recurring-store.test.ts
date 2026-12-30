import { beforeEach, describe, expect, it } from "vitest";

import { balanceOf, createTestDb } from "@/shared/forex/test/sqlite-test-db";

import { occurrenceId, type RecurringInput } from "./recurring-rules";
import { loadRule, recordOccurrence, runAutoRules, saveRule, setRuleActive, skipOccurrence } from "./recurring-store";

// Jadwal di atas skema sungguhan (semua migrasi desktop).
let test: ReturnType<typeof createTestDb>;

const input = (overrides: Partial<RecurringInput> = {}): RecurringInput => ({
  type: "expense",
  amount: 1000,
  note: "WiFi",
  accountId: "kas",
  transferAccountId: null,
  categoryId: "tagihan",
  budgetMode: "auto",
  budgetId: null,
  frequency: "monthly",
  startDate: "2026-12-05",
  endDate: null,
  mode: "ask",
  ...overrides,
});

const rows = () => test.sqlite.prepare("SELECT * FROM transactions ORDER BY date").all() as Record<string, unknown>[];

beforeEach(() => {
  test = createTestDb();
  test.sqlite.exec(`
    INSERT INTO accounts (id, name, initial_balance, account_type) VALUES ('kas', 'Kas', 10000, 'cash');
    INSERT INTO categories (id, name, type) VALUES ('tagihan', 'Tagihan', 'expense');
    INSERT INTO budgets (id, name, kind) VALUES ('b1', 'Rumah', 'monthly');
    INSERT INTO budget_categories (id, budget_id, category_id) VALUES ('bc1', 'b1', 'tagihan');
  `);
});

describe("catat jatuh tempo", () => {
  it("membuat satu transaksi biasa dengan anggaran bawaan, lalu jadwalnya maju", async () => {
    const id = await saveRule(test.db, input(), "2026-12-01");
    await recordOccurrence(test.db, id, "2026-12-05", 1500);

    expect(rows()).toMatchObject([
      { id: occurrenceId(id, "2026-12-05"), amount: 1500, date: "2026-12-05T08:00", budget_id: "b1" },
    ]);
    expect(balanceOf(test.sqlite, "kas")).toBe(8500);
    expect((await loadRule(test.db, id))?.nextDate).toBe("2027-01-05");
  });

  it("ditekan dua kali tidak mencatat dua kali", async () => {
    const id = await saveRule(test.db, input(), "2026-12-01");
    await recordOccurrence(test.db, id, "2026-12-05");
    expect(await recordOccurrence(test.db, id, "2026-12-05")).toBeNull();
    expect(rows()).toHaveLength(1);
  });

  it("lewati memajukan jadwal tanpa transaksi", async () => {
    const id = await saveRule(test.db, input(), "2026-12-01");
    expect(await skipOccurrence(test.db, id, "2026-12-05")).toBe(true);
    expect(rows()).toHaveLength(0);
    expect((await loadRule(test.db, id))?.nextDate).toBe("2027-01-05");
  });

  it("akun yang sudah tidak ada ditolak dan jadwalnya tidak maju", async () => {
    const id = await saveRule(test.db, input({ accountId: "hilang" }), "2026-12-01");
    await expect(recordOccurrence(test.db, id, "2026-12-05")).rejects.toThrow("Akun");
    expect((await loadRule(test.db, id))?.nextDate).toBe("2026-12-05");
  });
});

describe("otomatis", () => {
  it("mengejar semua yang terlewat dan membiarkan jadwal 'tanya dulu'", async () => {
    const auto = await saveRule(test.db, input({ mode: "auto" }), "2026-12-01");
    await saveRule(test.db, input({ note: "Listrik" }), "2026-12-01");

    const result = await runAutoRules(test.db, "2027-02-10");

    expect(result.recorded.map((item) => item.ruleId)).toEqual([auto, auto, auto]);
    expect(rows().map((row) => row.date)).toEqual(["2026-12-05T08:00", "2027-01-05T08:00", "2027-02-05T08:00"]);
    expect((await runAutoRules(test.db, "2027-02-10")).recorded).toEqual([]);
  });

  it("jadwal yang dijeda tidak dicatat, dan dilanjutkan tidak menagih masa jeda", async () => {
    const id = await saveRule(test.db, input({ mode: "auto" }), "2026-12-01");
    await setRuleActive(test.db, id, false, "2026-12-01");
    expect((await runAutoRules(test.db, "2027-02-10")).recorded).toEqual([]);
    await setRuleActive(test.db, id, true, "2027-02-10");
    expect((await loadRule(test.db, id))?.nextDate).toBe("2027-03-05");
  });
});

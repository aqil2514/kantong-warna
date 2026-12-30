import { describe, expect, it } from "vitest";

import { createSqliteTestDb } from "@/lib/database/testing/sqlite-test-db";

import { occurrenceId } from "./recurring-rules";
import { loadRule, recordOccurrence, runAutoRules, saveRule } from "./recurring-store";

// Jadwal di atas skema sungguhan (semua migrasi mobile), termasuk trigger antrean sync.
async function setup() {
  const db = await createSqliteTestDb();
  await db.execAsync(`
    INSERT INTO accounts (id, name, initial_balance, account_type) VALUES ('kas', 'Kas', 10000, 'cash');
  `);
  const id = await saveRule(
    db,
    {
      type: "expense",
      amount: 1000,
      note: "WiFi",
      accountId: "kas",
      transferAccountId: null,
      categoryId: null,
      budgetMode: "auto",
      budgetId: null,
      frequency: "monthly",
      startDate: "2026-12-05",
      endDate: null,
      mode: "auto",
    },
    "2026-12-01"
  );
  return { db, id };
}

const queued = (db: Awaited<ReturnType<typeof setup>>["db"]) =>
  db.getAllAsync<{ table_name: string; row_id: string }>("SELECT table_name, row_id FROM cloud_sync_queue ORDER BY id");

describe("jadwal berulang di HP", () => {
  it("jadwal baru masuk antrean sync", async () => {
    const { db, id } = await setup();
    expect(await queued(db)).toContainEqual({ table_name: "recurring_rules", row_id: id });
  });

  it("catat otomatis membuat transaksi yang id-nya sama dengan di PC, sekali saja", async () => {
    const { db, id } = await setup();
    expect((await runAutoRules(db, "2026-12-05")).recorded).toHaveLength(1);
    expect((await runAutoRules(db, "2026-12-05")).recorded).toHaveLength(0);
    expect(await db.getAllAsync("SELECT id, date FROM transactions")).toMatchObject([
      { id: occurrenceId(id, "2026-12-05"), date: "2026-12-05T08:00" },
    ]);
    expect((await loadRule(db, id))?.nextDate).toBe("2027-01-05");
    expect(await recordOccurrence(db, id, "2026-12-05")).toBeNull();
  });
});

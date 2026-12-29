import { describe, expect, it } from "vitest";
import { createSqliteTestDb } from "@/lib/database/testing/sqlite-test-db";
import { countsOf, readData, replaceData } from "./database";
import type { BackupData } from "./types";

async function seeded() {
  const db = await createSqliteTestDb();
  await db.execAsync(`
    INSERT INTO accounts (id, name, initial_balance) VALUES ('a1', 'Dompet', 1000);
    INSERT INTO categories (id, name, type) VALUES ('c1', 'Makan', 'expense');
    INSERT INTO transactions (id, type, amount, account_id, category_id, note, date, has_attachment)
      VALUES ('t1', 'expense', 500, 'a1', 'c1', 'nasi', '2026-12-30T07:00', 1);
    INSERT INTO transaction_attachments (id, transaction_id, file_path) VALUES ('f1', 't1', 'file:///x/f1.jpg');
  `);
  return db;
}

const count = async (db: Awaited<ReturnType<typeof seeded>>, table: string) =>
  (await db.getFirstAsync<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}`))?.total;

describe("memulihkan data", () => {
  it("mengganti seluruh data dan mematikan sync", async () => {
    const data = await readData(await seeded());
    const target = await createSqliteTestDb();
    await target.execAsync(`
      INSERT INTO accounts (id, name, initial_balance) VALUES ('lama', 'Lama', 0);
      UPDATE cloud_sync_state SET worker_url = 'https://contoh.test', checkpoint = '2026-12-01' WHERE id = 1;
    `);

    expect(await replaceData(target, data)).toBe(0);

    expect(await readData(target)).toEqual(data);
    expect(countsOf(data)).toMatchObject({ transactions: 1, accounts: 1, categories: 1, attachments: 1 });
    expect(await count(target, "cloud_sync_queue")).toBe(0);
    expect(
      await target.getFirstAsync("SELECT worker_url, checkpoint, applying_pull FROM cloud_sync_state")
    ).toMatchObject({ worker_url: null, checkpoint: null, applying_pull: 0 });
  });

  it("menerima cadangan desktop: baris terhapus dilewati dan penanda lampiran dihitung", async () => {
    const data: BackupData = {
      tables: {
        accounts: [
          { id: "a1", name: "Dompet", initial_balance: 0, sync_source: "pc", deleted_at: null },
          { id: "a2", name: "Sudah dihapus", initial_balance: 0, deleted_at: "2026-12-01" },
        ],
        transactions: [
          {
            id: "t1",
            type: "income",
            amount: 10,
            account_id: "a1",
            category_id: "tidak-ada",
            note: "",
            date: "2026-12-30T07:00",
            deleted_at: null,
          },
        ],
        transaction_attachments: [{ id: "f1", transaction_id: "t1", file_path: "file:///x/f1.jpg" }],
        debt_amount_adjustments: [{ id: "x" }],
      },
    };
    const target = await createSqliteTestDb();

    expect(await replaceData(target, data)).toBe(0);

    expect(await count(target, "accounts")).toBe(1);
    expect(await target.getFirstAsync("SELECT category_id, has_attachment FROM transactions")).toMatchObject({
      category_id: null,
      has_attachment: 1,
    });
  });
});

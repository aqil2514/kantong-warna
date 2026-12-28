import { beforeEach, describe, expect, it } from "vitest";
import { createTestEnv, MCP_TOKEN, PC_TOKEN } from "../../../test/d1";
import app from "../../index";

// Anggaran lewat route sungguhan. Nomor = docs/concept/aturan-anggaran.md.

let env: ReturnType<typeof createTestEnv>["env"];
let db: ReturnType<typeof createTestEnv>["db"];

function send(method: string, path: string, body?: unknown, token: string = PC_TOKEN) {
  return app.request(
    path,
    {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env
  );
}

const budget = (overrides: Record<string, unknown> = {}) => ({
  id: "b1",
  name: "Makan",
  kind: "monthly",
  categoryIds: [{ id: "bc1", categoryId: "makan" }],
  limits: [{ id: "bl1", month: "2026-12", amount: 10_000, oneMonth: false }],
  updatedAt: "2026-12-10 00:00:00",
  ...overrides,
});

const trx = (overrides: Record<string, unknown> = {}) => ({
  id: "t1",
  type: "expense",
  amount: 1000,
  note: "uji",
  date: "2026-12-24T12:00",
  accountId: "kas",
  categoryId: "makan",
  ...overrides,
});

const LATER = "2099-01-01 00:00:00";

function rows(sql: string) {
  return db.prepare(sql).all() as Record<string, unknown>[];
}

const storedBudget = (id = "t1") => rows(`SELECT budget_id FROM transactions WHERE id = '${id}'`)[0].budget_id;

async function sync(since?: string) {
  const response = await send("GET", since ? `/sync?since=${encodeURIComponent(since)}` : "/sync");
  return (await response.json()) as {
    budgets: Record<string, unknown>[];
    transactions: Record<string, unknown>[];
  };
}

beforeEach(() => {
  ({ env, db } = createTestEnv());
  const now = "'2026-12-01 00:00:00'";
  const account = (id: string, type: string) =>
    `INSERT INTO accounts (id, name, account_type, initial_balance, created_at) VALUES ('${id}', '${id}', '${type}', 100000, ${now});`;
  db.exec(`
    ${account("kas", "cash")}
    ${account("bank", "cash")}
    INSERT INTO categories (id, name, type, parent_id, created_at) VALUES
      ('gaji', 'Gaji', 'income', NULL, ${now}), ('makan', 'Makan', 'expense', NULL, ${now}),
      ('jajan', 'Jajan', 'expense', 'makan', ${now}), ('transport', 'Transport', 'expense', NULL, ${now});
  `);
});

describe("kirim dan tarik anggaran", () => {
  it("tersimpan lengkap dan ikut di /sync", async () => {
    expect((await send("POST", "/budgets/push", budget())).status).toBe(201);
    expect((await sync()).budgets).toEqual([
      {
        id: "b1",
        name: "Makan",
        kind: "monthly",
        categoryIds: ["makan"],
        limits: [{ month: "2026-12", amount: 10_000, oneMonth: false }],
        updatedAt: "2026-12-10 00:00:00",
        deletedAt: null,
      },
    ]);
  });

  it("kiriman yang lebih lama diabaikan, yang lebih baru mengganti seluruh anaknya", async () => {
    await send("POST", "/budgets/push", budget());
    await send("POST", "/budgets/push", budget({ name: "Lama", updatedAt: "2026-12-01 00:00:00" }));
    expect(rows("SELECT name FROM budgets")).toEqual([{ name: "Makan" }]);

    await send(
      "POST",
      "/budgets/push",
      budget({
        name: "Baru",
        categoryIds: [{ id: "bc2", categoryId: "transport" }],
        limits: [{ id: "bl2", month: "2027-01", amount: 20_000, oneMonth: true }],
        updatedAt: LATER,
      })
    );
    expect(rows("SELECT category_id FROM budget_categories")).toEqual([{ category_id: "transport" }]);
    expect(rows("SELECT month, amount, one_month FROM budget_limits")).toEqual([
      { month: "2027-01", amount: 20_000, one_month: 1 },
    ]);
  });

  it("3. kategori hanya milik satu anggaran: yang datang belakangan mengambilnya", async () => {
    await send("POST", "/budgets/push", budget());
    await send(
      "POST",
      "/budgets/push",
      budget({ id: "b2", name: "Lain", categoryIds: [{ id: "bc2", categoryId: "makan" }], limits: [{ id: "bl2", month: "2026-12", amount: 1, oneMonth: false }] })
    );
    expect(rows("SELECT budget_id FROM budget_categories")).toEqual([{ budget_id: "b2" }]);
  });

  it("menolak bentuk yang salah dan kategori yang belum ada", async () => {
    expect((await send("POST", "/budgets/push", budget({ name: " " }))).status).toBe(400);
    expect((await send("POST", "/budgets/push", budget({ kind: "weekly" }))).status).toBe(400);
    const zero = budget({ limits: [{ id: "bl1", month: "2026-12", amount: 0, oneMonth: false }] });
    expect((await send("POST", "/budgets/push", zero)).status).toBe(400);
    const unknown = budget({ categoryIds: [{ id: "bc9", categoryId: "tidak-ada" }] });
    expect((await send("POST", "/budgets/push", unknown)).status).toBe(422);
    expect(rows("SELECT id FROM budgets")).toHaveLength(0);
  });

  it("15. hapus: transaksinya tetap ada tanpa anggaran, dan tidak dianggap berubah", async () => {
    await send("POST", "/budgets/push", budget());
    await send("POST", "/transactions", trx({ budgetId: "b1", updatedAt: "2026-12-11 00:00:00" }));

    expect((await send("DELETE", "/budgets/push/b1")).status).toBe(200);
    expect(rows("SELECT budget_id, updated_at, deleted_at FROM transactions")).toEqual([
      { budget_id: null, updated_at: "2026-12-11 00:00:00", deleted_at: null },
    ]);
    expect((await sync()).budgets[0]).toMatchObject({ id: "b1", categoryIds: [], limits: [] });
    expect((await sync()).budgets[0].deletedAt).not.toBeNull();
    expect((await send("DELETE", "/budgets/push/b1")).status).toBe(404);

    // Perangkat yang belum tahu anggarannya sudah dihapus tidak menghidupkan isiannya lagi.
    await send("POST", "/transactions", trx({ budgetId: "b1", updatedAt: LATER }));
    expect(storedBudget()).toBeNull();
  });

  it("menghapus kategori melepasnya dari anggaran", async () => {
    await send("POST", "/budgets/push", budget());
    const response = await send("DELETE", "/categories/makan", { childAction: "unassign", transactionAction: "unassign" });
    expect(response.status).toBe(200);
    expect(rows("SELECT id FROM budget_categories")).toHaveLength(0);
  });
});

describe("isian anggaran pada transaksi", () => {
  beforeEach(async () => {
    await send("POST", "/budgets/push", budget());
  });

  it("kiriman PC/HP disimpan apa adanya, tanpa isian otomatis", async () => {
    await send("POST", "/transactions", trx());
    expect(storedBudget()).toBeNull();

    await send("POST", "/transactions", trx({ budgetId: "b1", updatedAt: "2098-01-01 00:00:00" }));
    expect(storedBudget()).toBe("b1");
    expect((await sync()).transactions[0]).toMatchObject({ budgetId: "b1" });

    // Aplikasi lama tidak mengirim budgetId: isian tidak terhapus.
    await send("POST", "/transactions", trx({ note: "dari app lama", updatedAt: LATER }));
    expect(storedBudget()).toBe("b1");
  });

  it("anggaran yang belum sampai di cloud tetap disimpan", async () => {
    expect((await send("POST", "/transactions", trx({ budgetId: "menyusul" }))).status).toBe(201);
    expect(storedBudget()).toBe("menyusul");
  });

  it("11. pemasukan dan transfer tidak punya anggaran", async () => {
    await send("POST", "/transactions", trx({ type: "transfer", categoryId: null, transferAccountId: "bank", budgetId: "b1" }));
    expect(storedBudget()).toBeNull();
  });

  it("12. MCP: tidak dikirim berarti diisi dari kategori, termasuk subkategori", async () => {
    await send("POST", "/transactions", trx({ categoryId: "jajan" }), MCP_TOKEN);
    expect(storedBudget()).toBe("b1");
  });

  it("12. MCP: 'tanpa anggaran' yang dikirim dihormati", async () => {
    await send("POST", "/transactions", trx({ budgetId: null }), MCP_TOKEN);
    expect(storedBudget()).toBeNull();
  });

  it("12. MCP: ganti kategori mengikuti bawaan, kecuali isiannya dipilih manual", async () => {
    await send("POST", "/transactions", trx(), MCP_TOKEN);
    await send("PATCH", "/transactions/t1", trx({ categoryId: "transport", updatedAt: "2098-01-01 00:00:00" }), MCP_TOKEN);
    expect(storedBudget()).toBeNull();

    await send("PATCH", "/transactions/t1", trx({ categoryId: "transport", budgetId: "b1", updatedAt: "2098-02-01 00:00:00" }), MCP_TOKEN);
    await send("PATCH", "/transactions/t1", trx({ categoryId: "makan", updatedAt: "2098-03-01 00:00:00" }), MCP_TOKEN);
    await send("PATCH", "/transactions/t1", trx({ categoryId: "transport", budgetId: undefined, updatedAt: LATER }), MCP_TOKEN);
    expect(storedBudget()).toBeNull();
  });

  it("MCP: anggaran yang tidak dikenal ditolak", async () => {
    const response = await send("POST", "/transactions", trx({ budgetId: "ngawur" }), MCP_TOKEN);
    expect(response.status).toBe(422);
    expect(rows("SELECT id FROM transactions")).toHaveLength(0);
  });
});

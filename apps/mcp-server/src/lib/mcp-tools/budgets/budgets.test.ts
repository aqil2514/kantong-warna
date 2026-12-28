import type { McpServer } from "@modelcontextprotocol/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { registerAllMcpTools } from "..";

// Tool MCP dijalankan melawan Worker sungguhan (database SQLite di memori), supaya payload, aturan,
// dan bentuk /sync yang dipakai tool sama dengan yang dipakai aplikasi. Nomor = docs/concept/aturan-anggaran.md.

type Handler = (args: Record<string, unknown>, ctx: unknown) => Promise<{ content: { text: string }[] }>;
type Config = { inputSchema: z.ZodType };

const tools = new Map<string, { config: Config; handler: Handler }>();
const names: string[] = [];
registerAllMcpTools({
  registerTool: (name: string, config: Config, handler: Handler) => {
    names.push(name);
    tools.set(name, { config, handler });
  },
} as unknown as McpServer);

// Specifier sengaja lewat variabel: tipe milik Worker tidak ikut diperiksa oleh tsc/next build app ini.
const WORKER = join(__dirname, "../../../../../worker");
type TestDb = { exec(sql: string): void; prepare(sql: string): { all(): Record<string, unknown>[] } };

let db: TestDb;

beforeEach(async () => {
  const d1 = await import(/* @vite-ignore */ `${WORKER}/test/d1.ts`);
  const { default: app } = await import(/* @vite-ignore */ `${WORKER}/src/index.ts`);
  const created = d1.createTestEnv();
  db = created.db;
  db.exec(`
    INSERT INTO accounts (id, name, account_type, created_at) VALUES
      ('kas', 'Kas', 'cash', '2026-12-01'), ('titip', 'Titipan', 'third_party', '2026-12-01');
    INSERT INTO categories (id, name, type, parent_id, created_at) VALUES
      ('makan', 'Makan', 'expense', NULL, '2026-12-01'),
      ('jajan', 'Jajan', 'expense', 'makan', '2026-12-01'),
      ('transport', 'Transport', 'expense', NULL, '2026-12-01'),
      ('gaji', 'Gaji', 'income', NULL, '2026-12-01');
  `);

  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-28T05:00:00Z"));
  vi.stubEnv("WORKER_URL", "https://worker.test");
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    app.request(url.replace("https://worker.test", ""), init, created.env)
  );
  token = d1.MCP_TOKEN;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

let token = "";

/** Seperti server MCP: argumen divalidasi skema dulu, field yang tidak dikenal dibuang. */
async function call(name: string, args: Record<string, unknown>) {
  const tool = tools.get(name);
  if (!tool) throw new Error(`tool ${name} belum terdaftar`);
  const parsed = tool.config.inputSchema.parse(args) as Record<string, unknown>;
  // Jam test dibekukan; Worker mengabaikan ubahan yang capnya tidak lebih baru.
  vi.setSystemTime(Date.now() + 1000);
  const result = await tool.handler(parsed, { http: { authInfo: { token, scopes: [], clientId: "c" } } });
  const { text } = result.content[0];
  return text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text;
}

const rows = (sql: string) => db.prepare(sql).all();
const createBudget = async (args: Record<string, unknown> = {}) => {
  await call("create_budget", { name: "Makan", kind: "monthly", amount: 100_000, categoryIds: ["makan"], ...args });
  return rows("SELECT id FROM budgets ORDER BY rowid DESC LIMIT 1")[0].id as string;
};
const spend = (args: Record<string, unknown> = {}) =>
  call("create_transaction", {
    type: "expense",
    amount: 30_000,
    note: "uji",
    date: "2026-12-20",
    accountId: "kas",
    categoryId: "makan",
    ...args,
  });
const storedBudgetIds = () => rows("SELECT budget_id FROM transactions ORDER BY rowid").map((r) => r.budget_id);

describe("daftar tool", () => {
  const BUDGET_TOOLS = ["list_budgets", "create_budget", "update_budget", "delete_budget"];

  it("tidak ada nama tool yang dobel", () => {
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  it("tool anggaran terdaftar", () => {
    expect(names).toEqual(expect.arrayContaining(BUDGET_TOOLS));
  });

  it("semua tool lama tetap ada", () => {
    const before = JSON.parse(readFileSync(join(__dirname, "tool-names.before-budgets.json"), "utf8"));
    expect(names.filter((name) => !BUDGET_TOOLS.includes(name)).sort()).toEqual(before);
  });
});

describe("tool anggaran", () => {
  it("create_budget menyimpan batas mulai bulan berjalan dan kategori bawaannya", async () => {
    const id = await createBudget();

    expect(rows("SELECT name, kind, deleted_at FROM budgets")).toEqual([
      { name: "Makan", kind: "monthly", deleted_at: null },
    ]);
    expect(rows("SELECT budget_id, month, amount, one_month FROM budget_limits")).toEqual([
      { budget_id: id, month: "2026-12", amount: 100_000, one_month: 0 },
    ]);
    expect(rows("SELECT category_id FROM budget_categories")).toEqual([{ category_id: "makan" }]);
  });

  it("bulan berjalan memakai WIB, bukan UTC", async () => {
    vi.setSystemTime(new Date("2026-12-31T18:00:00Z"));
    await createBudget();

    expect(rows("SELECT month FROM budget_limits")).toEqual([{ month: "2027-01" }]);
  });

  it("aturan 1: nama kosong dan batas 0 ditolak", async () => {
    await expect(createBudget({ name: "  " })).rejects.toThrow("Nama anggaran wajib diisi");
    await expect(createBudget({ amount: 0 })).rejects.toThrow();
    expect(rows("SELECT id FROM budgets")).toEqual([]);
  });

  it("aturan 3: kategori milik anggaran lain ditolak, tidak diambil diam-diam", async () => {
    const id = await createBudget();

    await expect(createBudget({ name: "Lain" })).rejects.toThrow('sudah dipakai anggaran "Makan"');
    expect(rows("SELECT budget_id FROM budget_categories")).toEqual([{ budget_id: id }]);
  });

  it("kategori tidak dikenal atau kategori pemasukan ditolak", async () => {
    await expect(createBudget({ categoryIds: ["tidak-ada"] })).rejects.toThrow("Kategori");
    await expect(createBudget({ categoryIds: ["gaji"] })).rejects.toThrow("pengeluaran");
    expect(rows("SELECT id FROM budgets")).toEqual([]);
  });

  it("list_budgets menghitung terpakai, sisa, dan yang belum masuk anggaran (aturan 4-7)", async () => {
    const id = await createBudget();
    await spend(); // ikut lewat kategori bawaan
    await spend({ categoryId: "jajan", amount: 5_000 }); // subkategori ikut induk
    await spend({ date: "2026-11-20", amount: 70_000 }); // bulan lain
    await spend({ categoryId: "transport", amount: 8_000 }); // tanpa anggaran

    const result = await call("list_budgets", {});

    expect(result).toEqual({
      month: "2026-12",
      items: [
        {
          id,
          name: "Makan",
          kind: "monthly",
          categoryIds: ["makan"],
          categoryNames: ["Makan"],
          limit: 100_000,
          spent: 35_000,
          remaining: 65_000,
        },
      ],
      unassigned: { count: 1, total: 8_000 },
    });
  });

  it("aturan 8: sekali pakai menjumlah semua bulan", async () => {
    await createBudget({ kind: "once" });
    await spend({ date: "2026-11-20" });
    await spend();

    expect((await call("list_budgets", { month: "2026-12" })).items[0].spent).toBe(60_000);
  });

  it("aturan 14: batas baru berlaku mulai bulan itu, bulan lalu tetap", async () => {
    const id = await createBudget({ month: "2026-11" });
    await call("update_budget", { budgetId: id, amount: 200_000 });

    const limit = async (month: string) => (await call("list_budgets", { month })).items[0].limit;
    expect([await limit("2026-11"), await limit("2026-12"), await limit("2027-01")]).toEqual([
      100_000, 200_000, 200_000,
    ]);
  });

  it("aturan 14: batas untuk satu bulan saja", async () => {
    const id = await createBudget({ month: "2026-11" });
    await call("update_budget", { budgetId: id, amount: 150_000, oneMonth: true });

    const limit = async (month: string) => (await call("list_budgets", { month })).items[0].limit;
    expect([await limit("2026-12"), await limit("2027-01")]).toEqual([150_000, 100_000]);
  });

  it("update_budget yang hanya mengganti nama tidak mengubah batas dan kategori", async () => {
    const id = await createBudget({ month: "2026-11" });
    await call("update_budget", { budgetId: id, name: "Makan bulanan" });

    expect(rows("SELECT name FROM budgets")).toEqual([{ name: "Makan bulanan" }]);
    expect(rows("SELECT month, amount FROM budget_limits")).toEqual([{ month: "2026-11", amount: 100_000 }]);
    expect(rows("SELECT category_id FROM budget_categories")).toEqual([{ category_id: "makan" }]);
  });

  it("update_budget menolak id yang tidak ada atau sudah dihapus, tanpa menghidupkannya lagi", async () => {
    const id = await createBudget();
    await call("delete_budget", { budgetId: id, confirm: true });

    expect(await call("update_budget", { budgetId: id, name: "Hidup lagi" })).toContain("tidak ditemukan");
    expect(rows("SELECT name FROM budgets WHERE deleted_at IS NULL")).toEqual([]);
  });

  it("aturan 15: delete_budget menyisakan transaksinya, tanpa anggaran", async () => {
    const id = await createBudget();
    await spend();

    await call("delete_budget", { budgetId: id, confirm: true });

    expect(storedBudgetIds()).toEqual([null]);
    expect((await call("list_budgets", {})).items).toEqual([]);
  });

  it("delete_budget wajib confirm", async () => {
    const id = await createBudget();

    await expect(call("delete_budget", { budgetId: id })).rejects.toThrow();
    expect(rows("SELECT id FROM budgets WHERE deleted_at IS NULL")).toHaveLength(1);
  });
});

describe("anggaran di tool transaksi", () => {
  it("aturan 12: budgetId tidak dikirim diisi otomatis, null dihormati", async () => {
    const id = await createBudget();

    await spend();
    await spend({ budgetId: null });

    expect(storedBudgetIds()).toEqual([id, null]);
  });

  it("create_transaction menerima budgetId pilihan sendiri dan menolak yang tidak ada", async () => {
    await createBudget();
    const other = await createBudget({ name: "Lain", categoryIds: [] });

    await spend({ budgetId: other });
    await expect(spend({ budgetId: "tidak-ada" })).rejects.toThrow("Anggaran tidak ditemukan");

    expect(storedBudgetIds()).toEqual([other]);
  });

  it("update_transaction bisa memindah anggaran, dan tanpa budgetId pilihan manual tetap", async () => {
    await createBudget();
    const other = await createBudget({ name: "Lain", categoryIds: [] });
    await spend();
    const [{ id }] = rows("SELECT id FROM transactions");
    const same = { transactionId: id, type: "expense", amount: 1, note: "uji", date: "2026-12-20", accountId: "kas" };

    await call("update_transaction", { ...same, categoryId: "makan", budgetId: other });
    await call("update_transaction", { ...same, categoryId: "transport" });

    expect(storedBudgetIds()).toEqual([other]);
  });

  it("list_transactions menampilkan nama anggaran dan bisa difilter budgetId", async () => {
    const id = await createBudget();
    await spend();
    await spend({ categoryId: "transport" });

    const all = await call("list_transactions", {});
    const filtered = await call("list_transactions", { budgetId: id });

    expect(all.map((t: { budgetName: string | null }) => t.budgetName).sort()).toEqual(["Makan", null]);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]).toMatchObject({ budgetId: id, budgetName: "Makan" });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDb, type Transaction } from "@/lib/db";
import { createTransaction } from "@/features/transactions/form/add-edit/hooks/create-transaction";
import { updateTransaction } from "@/features/transactions/form/add-edit/hooks/update-transaction";
import type { TransactionFormOutput } from "@/features/transactions/form/add-edit/schema";
import { getTransactionDebtStatus } from "@/shared/debts/use-transaction-debt-status";
import { createTestDb } from "@/shared/forex/test/sqlite-test-db";
import { applySyncResponse } from "@/shared/cloud-sync/pull-sync";
import type { SyncResponse } from "@/shared/cloud-sync/worker-client";
import { deleteTransaction } from "@/shared/transactions/delete-transaction";
import {
  assignBudget,
  deleteBudget,
  loadBudgetOverview,
  loadBudgets,
  loadBudgetTransactions,
  loadUnassigned,
  saveBudget,
  type SaveBudgetInput,
} from "./budget-store";

// Aturan anggaran di atas SQLite asli dengan semua migrasi. Nomor = docs/concept/aturan-anggaran.md.
vi.mock("@/lib/db", async (original) => ({ ...(await original<object>()), getDb: vi.fn() }));
vi.mock("@/shared/cloud-sync/push-on-write", () => ({
  pushOnWrite: vi.fn(),
  pushDeleteOnWrite: vi.fn(),
  pushDeleteTransactionOnWrite: vi.fn(),
}));

let db: ReturnType<typeof createTestDb>["db"];
let sqlite: ReturnType<typeof createTestDb>["sqlite"];

const values = (overrides: Partial<TransactionFormOutput> = {}): TransactionFormOutput => ({
  type: "expense",
  amount: 1000,
  account_id: "kas",
  category_id: "makan",
  transfer_account_id: null,
  note: "uji",
  description: null,
  date: "2026-12-24T12:00",
  contact_name: null,
  settle_debt_ids: [],
  unit: null,
  price_per_unit: null,
  investment_status: null,
  label_names: [],
  ...overrides,
});

const budget = (overrides: Partial<SaveBudgetInput> = {}): SaveBudgetInput => ({
  name: "Makan",
  kind: "monthly",
  amount: 10_000,
  categoryIds: ["makan"],
  month: "2026-12",
  ...overrides,
});

const stored = (id: string) => sqlite.prepare("SELECT * FROM transactions WHERE id = ?").get(id) as unknown as Transaction;
const budgetOf = (id: string) => (stored(id) as unknown as { budget_id: string | null }).budget_id;

async function item(budgetId: string, month = "2026-12") {
  const overview = await loadBudgetOverview(db, month);
  const found = overview.items.find((entry) => entry.budget.id === budgetId);
  if (!found) throw new Error("anggaran tidak ditemukan");
  return found;
}

beforeEach(() => {
  ({ db, sqlite } = createTestDb());
  vi.mocked(getDb).mockResolvedValue(db);
  sqlite.exec(`
    INSERT INTO accounts (id, name, account_type, initial_balance) VALUES
      ('kas', 'Kas', 'cash', 100000), ('bank', 'Bank', 'cash', 0), ('titip', 'Titipan', 'third_party', 0);
    INSERT INTO categories (id, name, type, parent_id) VALUES
      ('gaji', 'Gaji', 'income', NULL), ('makan', 'Makan', 'expense', NULL), ('jajan', 'Jajan', 'expense', 'makan'),
      ('transport', 'Transport', 'expense', NULL);
  `);
});

describe("simpan anggaran", () => {
  it("menyimpan nama, jenis, kategori bawaan, dan batas", async () => {
    const { id } = await saveBudget(db, budget());
    expect(await loadBudgets(db)).toEqual([
      { id, name: "Makan", kind: "monthly", categoryIds: ["makan"], limits: [{ month: "2026-12", amount: 10_000, oneMonth: false }] },
    ]);
  });

  it("1 dan 3. anggaran yang melanggar aturan tidak tersimpan", async () => {
    await saveBudget(db, budget());
    await expect(saveBudget(db, budget({ name: " " }))).rejects.toThrow(/Nama/);
    await expect(saveBudget(db, budget({ name: "Lain", amount: 0 }))).rejects.toThrow(/Batas/);
    await expect(saveBudget(db, budget({ name: "Lain" }))).rejects.toThrow(/Makan/);
    expect(await loadBudgets(db)).toHaveLength(1);
  });
});

describe("terpakai dan sisa", () => {
  it("4 dan 5. hanya pengeluaran berkas, beranggaran", async () => {
    const { id } = await saveBudget(db, budget());
    await createTransaction(values({ budget_id: id }));
    await createTransaction(values({ budget_id: null }));
    await createTransaction(values({ type: "income", category_id: "gaji", budget_id: id }));
    await createTransaction(values({ type: "transfer", category_id: null, transfer_account_id: "bank", budget_id: id }));
    sqlite.exec(`
      INSERT INTO transactions (id, type, amount, account_id, note, date, budget_id, is_cash_neutral)
        VALUES ('netral', 'expense', 500, 'kas', 'netral', '2026-12-01T00:00', '${id}', 1);
      INSERT INTO transactions (id, type, amount, account_id, note, date, budget_id)
        VALUES ('titipan', 'expense', 700, 'titip', 'titip', '2026-12-01T00:00', '${id}');
    `);

    expect((await item(id)).spent).toBe(1000);
  });

  it("5. pemasukan dan transfer disimpan tanpa anggaran", async () => {
    const { id } = await saveBudget(db, budget());
    const income = await createTransaction(values({ type: "income", category_id: "gaji", budget_id: id }));
    expect(budgetOf(income)).toBeNull();
  });

  it("6. sisa boleh minus dan transaksi tetap tersimpan", async () => {
    const { id } = await saveBudget(db, budget());
    await createTransaction(values({ amount: 12_500, budget_id: id }));
    expect(await item(id)).toMatchObject({ limit: 10_000, spent: 12_500, remaining: -2_500 });
  });

  it("7. tiap bulan: menurut tanggal transaksi, tanpa sisa bawaan", async () => {
    const { id } = await saveBudget(db, budget({ month: "2026-11" }));
    await createTransaction(values({ budget_id: id, date: "2026-11-30T23:59", amount: 4000 }));
    await createTransaction(values({ budget_id: id, date: "2026-12-01T00:00", amount: 1500 }));
    expect((await item(id, "2026-11")).spent).toBe(4000);
    expect(await item(id, "2026-12")).toMatchObject({ spent: 1500, remaining: 8500 });
  });

  it("8. sekali pakai: semua transaksi dijumlah", async () => {
    const { id } = await saveBudget(db, budget({ kind: "once", categoryIds: [] }));
    await createTransaction(values({ budget_id: id, date: "2026-11-30T10:00", amount: 4000 }));
    await createTransaction(values({ budget_id: id, date: "2027-01-02T10:00", amount: 1500 }));
    expect(await item(id, "2026-12")).toMatchObject({ spent: 5500, remaining: 4500 });
  });

  it("13. ubah dan hapus transaksi menghitung ulang sisa", async () => {
    const { id } = await saveBudget(db, budget());
    const tx = await createTransaction(values({ budget_id: id }));

    await updateTransaction(stored(tx), values({ amount: 2500, budget_id: id }), await getTransactionDebtStatus(db, tx));
    expect((await item(id)).spent).toBe(2500);

    await deleteTransaction(tx);
    expect((await item(id)).spent).toBe(0);
  });

  it("11. transaksi yang diubah jadi transfer melepas anggarannya", async () => {
    const { id } = await saveBudget(db, budget());
    const tx = await createTransaction(values({ budget_id: id }));
    await updateTransaction(
      stored(tx),
      values({ type: "transfer", category_id: null, transfer_account_id: "bank", budget_id: id }),
      await getTransactionDebtStatus(db, tx)
    );
    expect(budgetOf(tx)).toBeNull();
  });

  it("pengeluaran tanpa anggaran dihitung sebagai 'belum masuk anggaran' bulan itu", async () => {
    const { id } = await saveBudget(db, budget());
    await createTransaction(values({ budget_id: id }));
    await createTransaction(values({ budget_id: null, amount: 700 }));
    await createTransaction(values({ budget_id: null, amount: 900, date: "2026-11-01T10:00" }));
    expect((await loadBudgetOverview(db, "2026-12")).unassigned).toEqual({ count: 1, total: 700 });
  });
});

describe("14. ubah batas", () => {
  it("mulai bulan ini, bulan lalu tetap, atau satu bulan saja", async () => {
    const { id } = await saveBudget(db, budget({ month: "2026-11" }));
    await saveBudget(db, budget({ id, month: "2026-12", amount: 15_000 }));
    expect((await item(id, "2026-11")).limit).toBe(10_000);
    expect((await item(id, "2027-01")).limit).toBe(15_000);

    await saveBudget(db, budget({ id, month: "2027-02", amount: 30_000, oneMonth: true }));
    expect((await item(id, "2027-02")).limit).toBe(30_000);
    expect((await item(id, "2027-03")).limit).toBe(15_000);
  });

  it("mengubah nama tanpa mengubah batas tidak menambah catatan batas", async () => {
    const { id } = await saveBudget(db, budget({ month: "2026-11" }));
    await saveBudget(db, budget({ id, name: "Makan baru", month: "2026-12" }));
    expect((await loadBudgets(db))[0]).toMatchObject({ name: "Makan baru", limits: [{ month: "2026-11", amount: 10_000 }] });
  });
});

describe("15 dan 16", () => {
  it("15. hapus anggaran: transaksinya tetap ada, tanpa anggaran", async () => {
    const { id } = await saveBudget(db, budget());
    const tx = await createTransaction(values({ budget_id: id }));
    const { detachedIds } = await deleteBudget(db, id);
    expect(detachedIds).toEqual([tx]);
    expect(budgetOf(tx)).toBeNull();
    expect(await loadBudgets(db)).toEqual([]);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM budget_categories").get()).toEqual({ n: 0 });
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM budget_limits").get()).toEqual({ n: 0 });
  });

  it("16. masukkan transaksi bulan ini hanya mengisi yang belum punya anggaran", async () => {
    const other = await saveBudget(db, budget({ name: "Lain", categoryIds: [] }));
    const empty = await createTransaction(values({}));
    const child = await createTransaction(values({ category_id: "jajan" }));
    const taken = await createTransaction(values({ budget_id: other.id }));
    const lastMonth = await createTransaction(values({ date: "2026-11-02T10:00" }));
    const transport = await createTransaction(values({ category_id: "transport" }));

    const { id, assignedIds } = await saveBudget(db, budget({ includeMonthTransactions: true }));

    expect([...assignedIds].sort()).toEqual([empty, child].sort());
    expect(budgetOf(empty)).toBe(id);
    expect(budgetOf(child)).toBe(id);
    expect(budgetOf(taken)).toBe(other.id);
    expect(budgetOf(lastMonth)).toBeNull();
    expect(budgetOf(transport)).toBeNull();
  });
});

describe("daftar", () => {
  it("belum masuk anggaran: terbaru dulu, hilang setelah diisi", async () => {
    const { id } = await saveBudget(db, budget());
    const older = await createTransaction(values({ budget_id: null, date: "2026-12-01T10:00" }));
    const newer = await createTransaction(values({ budget_id: null, category_id: "jajan", date: "2026-12-05T10:00" }));
    await createTransaction(values({ budget_id: null, date: "2026-11-05T10:00" }));

    expect((await loadUnassigned(db, "2026-12")).map((row) => row.id)).toEqual([newer, older]);
    expect((await loadUnassigned(db, "2026-12"))[0]).toMatchObject({ category: "Jajan", amount: 1000 });

    await assignBudget(db, newer, id);
    expect((await loadUnassigned(db, "2026-12")).map((row) => row.id)).toEqual([older]);
    expect((await loadBudgetTransactions(db, id, 2)).map((row) => row.id)).toEqual([newer]);
  });
});

describe("sinkronisasi", () => {
  const empty = {
    checkpoint: "",
    accountGroups: [], categories: [], contacts: [], accounts: [], transactions: [], debts: [], debtPayments: [],
    debtAccounts: [], investmentAccounts: [], investmentPurchases: [], investmentSales: [], labels: [],
    transactionLabels: [], categoryLabels: [], accountLabels: [], categoryPeriods: [], thirdPartyFunds: [],
    forexAccounts: [], forexPurchases: [], forexSales: [],
  } satisfies SyncResponse;

  const cloudTransaction = {
    type: "expense" as const,
    amount: 1000,
    categoryId: "makan",
    accountId: "kas",
    transferAccountId: null,
    note: "dari cloud",
    description: null,
    date: "2026-12-10T10:00",
    contactId: null,
    source: "manual" as const,
    sourceRef: null,
    updatedAt: "2099-01-01 00:00:00",
    deletedAt: null,
    isCashNeutral: false,
  };

  it("anggaran dan isian transaksi dari cloud masuk; kategori berpindah ke yang datang belakangan", async () => {
    const local = await saveBudget(db, budget());
    await applySyncResponse({
      ...empty,
      budgets: [
        {
          id: "cloud",
          name: "Dari HP",
          kind: "monthly",
          categoryIds: ["makan"],
          limits: [{ month: "2026-12", amount: 20_000, oneMonth: false }],
          updatedAt: "2099-01-01 00:00:00",
          deletedAt: null,
        },
      ],
      transactions: [{ ...cloudTransaction, id: "t1", budgetId: "cloud" }],
    });

    expect((await item("cloud")).spent).toBe(1000);
    expect((await loadBudgets(db)).find((entry) => entry.id === local.id)?.categoryIds).toEqual([]);
  });

  it("15. anggaran yang dihapus di perangkat lain melepas transaksinya tanpa membuat transaksinya lebih baru", async () => {
    const { id } = await saveBudget(db, budget());
    const tx = await createTransaction(values({ budget_id: id }));
    sqlite.prepare("UPDATE transactions SET updated_at = ? WHERE id = ?").run("2026-12-01 00:00:00", tx);
    await applySyncResponse({
      ...empty,
      budgets: [
        {
          id,
          name: "Makan",
          kind: "monthly",
          categoryIds: [],
          limits: [],
          updatedAt: "2099-01-01 00:00:00",
          deletedAt: "2099-01-01 00:00:00",
        },
      ],
    });

    expect(await loadBudgets(db)).toEqual([]);
    expect(budgetOf(tx)).toBeNull();
    expect(sqlite.prepare("SELECT updated_at FROM transactions").get()).toEqual({ updated_at: "2026-12-01 00:00:00" });
  });

  it("Worker lama yang tidak mengirim budgetId tidak menghapus isian lokal", async () => {
    const { id } = await saveBudget(db, budget());
    const tx = await createTransaction(values({ budget_id: id }));
    await applySyncResponse({ ...empty, transactions: [{ ...cloudTransaction, id: tx }] });

    expect(stored(tx).note).toBe("dari cloud");
    expect(budgetOf(tx)).toBe(id);
  });
});

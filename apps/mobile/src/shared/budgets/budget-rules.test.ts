import { describe, expect, it } from "vitest";
import {
  canHaveBudget,
  changeLimit,
  checkBudgetRules,
  defaultBudgetId,
  followCategory,
  idsToBackfill,
  isManualChoice,
  limitForMonth,
  resolveBudgetId,
  spentForMonth,
  type BudgetCategories,
  type BudgetInput,
  type BudgetLimit,
  type CategoryNode,
} from "./budget-rules";

// Kasus yang sama diuji di desktop, mobile, dan worker. Nomor = aturan di docs/concept/aturan-anggaran.md.
const categories: CategoryNode[] = [
  { id: "makan", parentId: null },
  { id: "jajan", parentId: "makan" },
  { id: "kopi", parentId: "jajan" },
  { id: "warung", parentId: "makan" },
  { id: "transport", parentId: null },
  { id: "hiburan", parentId: null },
];

const budgets: BudgetCategories[] = [
  { id: "b-makan", name: "Makan Bulanan", categoryIds: ["makan"] },
  { id: "b-warung", name: "Warung", categoryIds: ["warung"] },
  { id: "b-jalan", name: "Jalan", categoryIds: ["transport"] },
  { id: "b-libur", name: "Liburan", categoryIds: [] },
];

const input: BudgetInput = { name: "Rumah", kind: "monthly", amount: 100_000, categoryIds: [] };

describe("1. nama wajib, batas lebih dari 0", () => {
  it("menerima anggaran yang lengkap", () => {
    expect(checkBudgetRules(input, budgets)).toBeNull();
  });

  it.each<[string, Partial<BudgetInput>, RegExp]>([
    ["nama kosong", { name: "" }, /Nama/],
    ["nama spasi saja", { name: "   " }, /Nama/],
    ["batas 0", { amount: 0 }, /Batas/],
    ["batas negatif", { amount: -1 }, /Batas/],
    ["batas bukan angka", { amount: Number.NaN }, /Batas/],
  ])("menolak %s", (_name, overrides, message) => {
    expect(checkBudgetRules({ ...input, ...overrides }, budgets)).toMatch(message);
  });
});

describe("2. jenis hanya tiap bulan atau sekali pakai", () => {
  it.each(["monthly", "once"] as const)("menerima %s", (kind) => {
    expect(checkBudgetRules({ ...input, kind }, budgets)).toBeNull();
  });

  it("menolak jenis lain", () => {
    expect(checkBudgetRules({ ...input, kind: "weekly" as BudgetInput["kind"] }, budgets)).toMatch(/Jenis/);
  });
});

describe("3. satu kategori hanya bawaan satu anggaran", () => {
  it("menolak kategori yang sudah dipakai, dengan nama anggarannya", () => {
    expect(checkBudgetRules({ ...input, categoryIds: ["transport"] }, budgets)).toMatch(/Jalan/);
  });

  it("anggaran yang sedang diubah boleh mempertahankan kategorinya", () => {
    expect(checkBudgetRules({ ...input, id: "b-jalan", categoryIds: ["transport"] }, budgets)).toBeNull();
  });

  it("subkategori dari kategori terpakai boleh jadi bawaan anggaran lain", () => {
    expect(checkBudgetRules({ ...input, categoryIds: ["jajan"] }, budgets)).toBeNull();
  });
});

describe("4 dan 5. yang boleh punya anggaran", () => {
  const expense = { type: "expense" as const, isCashNeutral: false, accountType: "cash" };

  it("pengeluaran biasa dihitung", () => {
    expect(canHaveBudget(expense)).toBe(true);
  });

  it.each([
    ["pemasukan", { type: "income" as const }],
    ["transfer", { type: "transfer" as const }],
    ["transaksi tanpa kas", { isCashNeutral: true }],
    ["akun titipan", { accountType: "third_party" }],
  ])("%s tidak dihitung", (_name, overrides) => {
    expect(canHaveBudget({ ...expense, ...overrides })).toBe(false);
  });
});

describe("7 dan 8. terpakai menurut jenis", () => {
  const totals = [
    { month: "2026-11", total: 30_000 },
    { month: "2026-12", total: 50_000 },
    { month: "2027-01", total: 7_000 },
  ];

  it("7. tiap bulan hanya menghitung bulan itu, tanpa sisa bawaan", () => {
    expect(spentForMonth("monthly", totals, "2026-12")).toBe(50_000);
    expect(spentForMonth("monthly", totals, "2027-01")).toBe(7_000);
    expect(spentForMonth("monthly", totals, "2027-02")).toBe(0);
  });

  it("8. sekali pakai menjumlah semuanya", () => {
    expect(spentForMonth("once", totals, "2027-02")).toBe(87_000);
  });
});

describe("9. isian otomatis dari kategori bawaan", () => {
  it.each<[string, string | null, string | null]>([
    ["kategori bawaan", "makan", "b-makan"],
    ["subkategori ikut induk", "jajan", "b-makan"],
    ["cucu kategori ikut induk teratas", "kopi", "b-makan"],
    ["subkategori dengan anggaran sendiri", "warung", "b-warung"],
    ["kategori tanpa anggaran", "hiburan", null],
    ["tanpa kategori", null, null],
  ])("%s", (_name, categoryId, expected) => {
    expect(defaultBudgetId(categoryId, categories, budgets)).toBe(expected);
  });

  it("induk yang melingkar tidak membuat macet", () => {
    const loop: CategoryNode[] = [
      { id: "a", parentId: "b" },
      { id: "b", parentId: "a" },
    ];
    expect(defaultBudgetId("a", loop, budgets)).toBeNull();
  });
});

describe("10. pilihan manual tidak tertimpa", () => {
  it("belum dipilih manual: mengikuti kategori", () => {
    const next = followCategory({ type: "expense", categoryId: "transport", budgetId: "b-makan", manual: false }, categories, budgets);
    expect(next).toEqual({ budgetId: "b-jalan", manual: false });
  });

  it.each([["b-libur"], [null]])("pilihan manual %s bertahan saat kategori diganti", (budgetId) => {
    const next = followCategory({ type: "expense", categoryId: "transport", budgetId, manual: true }, categories, budgets);
    expect(next).toEqual({ budgetId, manual: true });
  });

  it("transaksi lama yang anggarannya sama dengan bawaan dianggap otomatis", () => {
    expect(isManualChoice("b-makan", "jajan", categories, budgets)).toBe(false);
    expect(isManualChoice(null, "hiburan", categories, budgets)).toBe(false);
  });

  it("transaksi lama yang anggarannya beda dari bawaan dianggap manual, termasuk tanpa anggaran", () => {
    expect(isManualChoice("b-libur", "makan", categories, budgets)).toBe(true);
    expect(isManualChoice(null, "makan", categories, budgets)).toBe(true);
  });
});

describe("11. ganti tipe mengosongkan anggaran", () => {
  it.each(["income", "transfer"] as const)("%s", (type) => {
    const next = followCategory({ type, categoryId: "makan", budgetId: "b-libur", manual: true }, categories, budgets);
    expect(next).toEqual({ budgetId: null, manual: false });
  });

  it("kembali ke pengeluaran terisi otomatis lagi", () => {
    const cleared = followCategory({ type: "transfer", categoryId: null, budgetId: "b-libur", manual: true }, categories, budgets);
    const next = followCategory({ ...cleared, type: "expense", categoryId: "makan" }, categories, budgets);
    expect(next).toEqual({ budgetId: "b-makan", manual: false });
  });
});

describe("12. kiriman tanpa isian anggaran (MCP)", () => {
  const expense = { type: "expense" as const, categoryId: "makan" };

  it("isian tidak dikirim: diisi otomatis", () => {
    expect(resolveBudgetId({ ...expense, budgetId: undefined }, null, categories, budgets)).toBe("b-makan");
  });

  it("'tanpa anggaran' yang dikirim dihormati", () => {
    expect(resolveBudgetId({ ...expense, budgetId: null }, null, categories, budgets)).toBeNull();
  });

  it("anggaran yang dikirim dipakai", () => {
    expect(resolveBudgetId({ ...expense, budgetId: "b-libur" }, null, categories, budgets)).toBe("b-libur");
  });

  it("selain pengeluaran selalu kosong", () => {
    expect(resolveBudgetId({ type: "income", categoryId: "makan", budgetId: "b-libur" }, null, categories, budgets)).toBeNull();
  });

  it("ubah tanpa isian: anggaran otomatis mengikuti kategori baru", () => {
    const previous = { ...expense, budgetId: "b-makan" };
    const next = { type: "expense" as const, categoryId: "transport", budgetId: undefined };
    expect(resolveBudgetId(next, previous, categories, budgets)).toBe("b-jalan");
  });

  it.each([["b-libur"], [null]])("ubah tanpa isian: pilihan manual %s bertahan", (budgetId) => {
    const previous = { ...expense, budgetId };
    const next = { type: "expense" as const, categoryId: "transport", budgetId: undefined };
    expect(resolveBudgetId(next, previous, categories, budgets)).toBe(budgetId);
  });
});

describe("14. ubah batas", () => {
  const limits: BudgetLimit[] = [{ month: "2026-10", amount: 100, oneMonth: false }];

  it("berlaku mulai bulan yang diubah, bulan lalu tetap", () => {
    const next = changeLimit(limits, "2026-12", 150, false);
    expect(limitForMonth(next, "2026-11")).toBe(100);
    expect(limitForMonth(next, "2026-12")).toBe(150);
    expect(limitForMonth(next, "2027-03")).toBe(150);
  });

  it("untuk satu bulan saja", () => {
    const next = changeLimit(limits, "2026-12", 500, true);
    expect(limitForMonth(next, "2026-11")).toBe(100);
    expect(limitForMonth(next, "2026-12")).toBe(500);
    expect(limitForMonth(next, "2027-01")).toBe(100);
  });

  it("perubahan 'mulai bulan ini' mengganti perubahan sesudahnya, tapi pengecualian bulan depan tetap", () => {
    let next = changeLimit(limits, "2027-02", 900, false);
    next = changeLimit(next, "2027-03", 700, true);
    next = changeLimit(next, "2026-12", 150, false);
    expect(limitForMonth(next, "2027-02")).toBe(150);
    expect(limitForMonth(next, "2027-03")).toBe(700);
  });

  it("mengubah bulan yang sama dua kali tidak menumpuk catatan", () => {
    const next = changeLimit(changeLimit(limits, "2026-10", 200, false), "2026-10", 300, false);
    expect(next).toEqual([{ month: "2026-10", amount: 300, oneMonth: false }]);
  });

  it("'mulai bulan ini' menghapus pengecualian bulan itu", () => {
    const next = changeLimit(changeLimit(limits, "2026-12", 500, true), "2026-12", 150, false);
    expect(limitForMonth(next, "2026-12")).toBe(150);
  });

  it("bulan sebelum anggaran dibuat memakai batas pertama", () => {
    expect(limitForMonth(limits, "2026-01")).toBe(100);
  });
});

describe("16. masukkan transaksi bulan ini", () => {
  const row = {
    type: "expense" as const,
    isCashNeutral: false,
    accountType: "cash",
    categoryId: "makan" as string | null,
    budgetId: null as string | null,
    date: "2026-12-05T10:00",
  };

  it("hanya mengisi yang belum punya anggaran, bulan itu, kategori bawaannya", () => {
    const rows = [
      { ...row, id: "kosong" },
      { ...row, id: "subkategori", categoryId: "jajan" },
      { ...row, id: "sudah-terisi", budgetId: "b-libur" },
      { ...row, id: "bulan-lalu", date: "2026-11-30T23:59" },
      { ...row, id: "anggaran-lain", categoryId: "warung" },
      { ...row, id: "tanpa-kas", isCashNeutral: true },
      { ...row, id: "pemasukan", type: "income" as const },
    ];
    expect(idsToBackfill(rows, "b-makan", "2026-12", categories, budgets)).toEqual(["kosong", "subkategori"]);
  });
});

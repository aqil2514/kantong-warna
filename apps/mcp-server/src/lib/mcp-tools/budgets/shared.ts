import { z } from "zod";
import { checkBudgetRules, type BudgetInput, type BudgetLimit } from "@/lib/budget-rules";
import { newId } from "@/lib/mcp-context";
import type { SyncSnapshot } from "@/lib/sync-snapshot/entities";

export const monthField = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format bulan harus YYYY-MM, misal 2026-12");

/** Bulan berjalan menurut WIB; server jalan di UTC. */
export function currentMonthWib(now = new Date()): string {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

/** Worker akan memindahkan kategori milik anggaran lain tanpa bertanya, jadi ditolak di sini (aturan 1 dan 3). */
export function assertBudgetRules(snapshot: SyncSnapshot, input: BudgetInput): void {
  const reason = checkBudgetRules(
    input,
    snapshot.budgets.filter((b) => b.deletedAt === null)
  );
  if (reason) throw new Error(reason);

  for (const categoryId of input.categoryIds) {
    const category = snapshot.categories.find((c) => c.id === categoryId && c.deletedAt === null);
    if (!category) throw new Error(`Kategori dengan id ${categoryId} tidak ditemukan.`);
    if (category.type !== "expense") throw new Error(`Anggaran hanya untuk kategori pengeluaran, "${category.name}" bukan.`);
  }
}

/** Badan POST /budgets/push. Batas dan kategori bawaan selalu diganti seluruhnya. */
export function budgetPayload(input: Required<Pick<BudgetInput, "id" | "name" | "kind" | "categoryIds">>, limits: BudgetLimit[]) {
  return JSON.stringify({
    id: input.id,
    name: input.name.trim(),
    kind: input.kind,
    categoryIds: input.categoryIds.map((categoryId) => ({ id: newId(), categoryId })),
    limits: limits.map((limit) => ({ id: newId(), ...limit })),
  });
}

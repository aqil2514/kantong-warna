import type { Env } from "../../shared/env";
import type { SyncSource } from "../../shared/auth";
import { decideLww, nowText, resolveIncomingUpdatedAt } from "../../shared/lww";
import { findMissingParent } from "../../shared/parent-check";
import { canHaveBudget, resolveBudgetId, type BudgetCategories, type CategoryNode } from "./budget-rules";
import type { BudgetPayload } from "./schema";

export type UpsertBudgetResult = { status: "ok" } | { status: "stale" } | { status: "rejected"; reason: string };

export async function upsertBudget(env: Env, payload: BudgetPayload, syncSource: SyncSource): Promise<UpsertBudgetResult> {
  const existing = await env.DB.prepare("SELECT updated_at FROM budgets WHERE id = ?1")
    .bind(payload.id)
    .first<{ updated_at: string | null }>();

  const decision = decideLww(resolveIncomingUpdatedAt(payload.updatedAt), existing?.updated_at ?? null);
  if (decision.outcome === "stale") return { status: "stale" };

  const missingParent = await findMissingParent(
    env,
    payload.categoryIds.map((entry) => ({ table: "categories" as const, id: entry.categoryId, label: "Kategori" }))
  );
  if (missingParent) return { status: "rejected", reason: missingParent };

  // LWW menang CLEAR deleted_at juga, pola account-groups/service.ts.
  const head = existing
    ? env.DB.prepare("UPDATE budgets SET name = ?1, kind = ?2, updated_at = ?3, deleted_at = NULL WHERE id = ?4").bind(
        payload.name.trim(),
        payload.kind,
        decision.updatedAt,
        payload.id
      )
    : env.DB.prepare(
        `INSERT INTO budgets (id, name, kind, created_at, updated_at, sync_source) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
      ).bind(payload.id, payload.name.trim(), payload.kind, nowText(), decision.updatedAt, syncSource);

  await env.DB.batch([
    head,
    env.DB.prepare("DELETE FROM budget_limits WHERE budget_id = ?1").bind(payload.id),
    ...payload.limits.map((limit) =>
      env.DB.prepare("INSERT INTO budget_limits (id, budget_id, month, amount, one_month) VALUES (?1, ?2, ?3, ?4, ?5)").bind(
        limit.id,
        payload.id,
        limit.month,
        limit.amount,
        limit.oneMonth ? 1 : 0
      )
    ),
    env.DB.prepare("DELETE FROM budget_categories WHERE budget_id = ?1").bind(payload.id),
    // Satu kategori hanya milik satu anggaran: yang datang belakangan mengambilnya.
    ...payload.categoryIds.flatMap((entry) => [
      env.DB.prepare("DELETE FROM budget_categories WHERE category_id = ?1").bind(entry.categoryId),
      env.DB.prepare("INSERT INTO budget_categories (id, budget_id, category_id) VALUES (?1, ?2, ?3)").bind(
        entry.id,
        payload.id,
        entry.categoryId
      ),
    ]),
  ]);

  return { status: "ok" };
}

// Transaksinya tetap ada, tanpa anggaran. updated_at transaksi sengaja TIDAK dinaikkan: tiap perangkat melepasnya
// sendiri saat menerima anggaran terhapus, dan menaikkannya akan mengalahkan perubahan transaksi yang belum terkirim.
export async function deleteBudget(env: Env, id: string): Promise<{ status: "ok" } | { status: "not_found" }> {
  const existing = await env.DB.prepare("SELECT id FROM budgets WHERE id = ?1 AND deleted_at IS NULL")
    .bind(id)
    .first<{ id: string }>();
  if (!existing) return { status: "not_found" };

  await env.DB.batch([
    env.DB.prepare("UPDATE transactions SET budget_id = NULL WHERE budget_id = ?1").bind(id),
    env.DB.prepare("DELETE FROM budget_limits WHERE budget_id = ?1").bind(id),
    env.DB.prepare("DELETE FROM budget_categories WHERE budget_id = ?1").bind(id),
    env.DB.prepare("UPDATE budgets SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2").bind(nowText(), id),
  ]);
  return { status: "ok" };
}

async function loadRuleData(env: Env): Promise<{ categories: CategoryNode[]; budgets: BudgetCategories[] }> {
  const categories = await env.DB.prepare("SELECT id, parent_id FROM categories WHERE deleted_at IS NULL").all<{
    id: string;
    parent_id: string | null;
  }>();
  const budgets = await env.DB.prepare("SELECT id, name FROM budgets WHERE deleted_at IS NULL").all<{
    id: string;
    name: string;
  }>();
  const links = await env.DB.prepare("SELECT budget_id, category_id FROM budget_categories").all<{
    budget_id: string;
    category_id: string;
  }>();

  return {
    categories: categories.results.map((row) => ({ id: row.id, parentId: row.parent_id })),
    budgets: budgets.results.map((budget) => ({
      ...budget,
      categoryIds: links.results.filter((row) => row.budget_id === budget.id).map((row) => row.category_id),
    })),
  };
}

type TransactionType = "income" | "expense" | "transfer";

export type StoredBudgetResult =
  // value undefined = biarkan nilai tersimpan.
  { status: "ok"; value: string | null | undefined } | { status: "rejected"; reason: string };

/** Nilai `transactions.budget_id` untuk sebuah kiriman transaksi. */
export async function resolveStoredBudgetId(
  env: Env,
  next: {
    type: TransactionType;
    categoryId: string | null;
    budgetId: string | null | undefined;
    accountId: string;
    isCashNeutral: boolean;
  },
  previous: { type: TransactionType; categoryId: string | null; budgetId: string | null } | null,
  syncSource: SyncSource
): Promise<StoredBudgetResult> {
  if (next.type !== "expense") return { status: "ok", value: null };

  if (typeof next.budgetId === "string") {
    const budget = await env.DB.prepare("SELECT deleted_at FROM budgets WHERE id = ?1")
      .bind(next.budgetId)
      .first<{ deleted_at: string | null }>();
    if (budget?.deleted_at) return { status: "ok", value: null };
    // PC/HP bisa mengirim transaksi sebelum anggarannya sampai; MCP memilih dari yang sudah ada di cloud.
    if (!budget && syncSource !== "pc") return { status: "rejected", reason: "Anggaran tidak ditemukan." };
    return { status: "ok", value: next.budgetId };
  }

  // PC/HP sudah mengisi otomatis di formnya sendiri (aturan 12 hanya untuk MCP).
  if (next.budgetId === null || syncSource === "pc") return { status: "ok", value: next.budgetId };

  const account = await env.DB.prepare("SELECT account_type FROM accounts WHERE id = ?1")
    .bind(next.accountId)
    .first<{ account_type: string }>();
  const counted = canHaveBudget({
    type: next.type,
    isCashNeutral: next.isCashNeutral,
    accountType: account?.account_type ?? null,
  });
  if (!counted) return { status: "ok", value: null };

  const { categories, budgets } = await loadRuleData(env);
  return { status: "ok", value: resolveBudgetId(next, previous, categories, budgets) };
}

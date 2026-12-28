import type { Context } from "hono";
import type { AppContext } from "../../shared/auth";
import { isBudgetPayload } from "./schema";
import { deleteBudget, upsertBudget } from "./service";

export async function handlePostBudgetPush(c: Context<AppContext>) {
  const body = await c.req.json().catch(() => null);
  if (!isBudgetPayload(body)) {
    return c.json({ error: "Invalid payload" }, 400);
  }

  const result = await upsertBudget(c.env, body, c.get("syncSource"));
  if (result.status === "rejected") {
    return c.json({ error: result.reason }, 422);
  }
  if (result.status === "stale") {
    return c.json({ status: "ignored", id: body.id });
  }
  return c.json({ status: "ok", id: body.id }, 201);
}

export async function handleDeleteBudgetPush(c: Context<AppContext>) {
  const id = c.req.param("id");
  if (!id) return c.json({ error: "Missing budget id" }, 400);

  const result = await deleteBudget(c.env, id);
  if (result.status === "not_found") {
    return c.json({ error: "Budget not found" }, 404);
  }
  return c.json({ status: "ok", id }, 200);
}

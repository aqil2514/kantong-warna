import type { Context } from "hono";
import type { AppContext } from "../../shared/auth";
import { isRecurringPayload } from "./schema";
import { deleteRule, upsertRule } from "./service";

export async function handlePostRecurringPush(c: Context<AppContext>) {
  const body = await c.req.json().catch(() => null);
  if (!isRecurringPayload(body)) {
    return c.json({ error: "Invalid payload" }, 400);
  }

  const result = await upsertRule(c.env, body, c.get("syncSource"));
  if (result.status === "stale") {
    return c.json({ status: "ignored", id: body.id });
  }
  return c.json({ status: "ok", id: body.id }, 201);
}

export async function handleDeleteRecurringPush(c: Context<AppContext>) {
  const id = c.req.param("id");
  if (!id) return c.json({ error: "Missing rule id" }, 400);

  const result = await deleteRule(c.env, id);
  if (result.status === "not_found") {
    return c.json({ error: "Recurring rule not found" }, 404);
  }
  return c.json({ status: "ok", id }, 200);
}

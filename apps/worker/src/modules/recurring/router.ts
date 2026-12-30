import { Hono } from "hono";
import type { AppContext } from "../../shared/auth";
import { requireAuth } from "../../shared/auth";
import { handleDeleteRecurringPush, handlePostRecurringPush } from "./controller";

export const recurringRouter = new Hono<AppContext>();

recurringRouter.use(requireAuth);
recurringRouter.post("/push", handlePostRecurringPush);
recurringRouter.delete("/push/:id", handleDeleteRecurringPush);

import { Hono } from "hono";
import type { AppContext } from "../../shared/auth";
import { requireAuth } from "../../shared/auth";
import { handleDeleteBudgetPush, handlePostBudgetPush } from "./controller";

export const budgetsRouter = new Hono<AppContext>();

budgetsRouter.use(requireAuth);
budgetsRouter.post("/push", handlePostBudgetPush);
budgetsRouter.delete("/push/:id", handleDeleteBudgetPush);

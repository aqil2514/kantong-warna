import type { McpServer } from "@modelcontextprotocol/server";
import { registerListBudgets } from "./list-budgets";
import { registerCreateBudget } from "./create-budget";
import { registerUpdateBudget } from "./update-budget";
import { registerDeleteBudget } from "./delete-budget";

export function registerBudgetsMcpTools(server: McpServer) {
  registerListBudgets(server);
  registerCreateBudget(server);
  registerUpdateBudget(server);
  registerDeleteBudget(server);
}

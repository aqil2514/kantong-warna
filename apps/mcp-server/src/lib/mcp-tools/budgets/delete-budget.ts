import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getToken } from "@/lib/mcp-context";
import { workerFetch } from "@/lib/worker-client";

export function registerDeleteBudget(server: McpServer) {
  server.registerTool(
    "delete_budget",
    {
      title: "Hapus Anggaran",
      description: "Hapus Anggaran berdasarkan ID. Transaksinya tetap ada, jadi tanpa anggaran. Wajib confirm:true.",
      inputSchema: z.object({
        budgetId: z.string(),
        confirm: z.literal(true).describe("Harus true, konfirmasi eksplisit sebelum menghapus"),
      }),
    },
    async ({ budgetId }, ctx) => {
      const token = getToken(ctx);
      const result = await workerFetch(token, `/budgets/push/${budgetId}`, { method: "DELETE" });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );
}

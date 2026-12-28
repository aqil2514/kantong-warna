import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getToken } from "@/lib/mcp-context";
import { workerFetch } from "@/lib/worker-client";
import { fetchFullSnapshot, summarizeBudgets } from "@/lib/sync-snapshot/entities";
import { currentMonthWib, monthField } from "./shared";

export function registerListBudgets(server: McpServer) {
  server.registerTool(
    "list_budgets",
    {
      title: "Daftar Anggaran",
      description:
        "Lihat semua Anggaran beserta batas, terpakai, dan sisa pada satu bulan, plus pengeluaran bulan itu yang belum masuk anggaran mana pun. Sisa boleh minus. Anggaran sekali pakai (kind=once) menjumlah semua bulan.",
      inputSchema: z.object({ month: monthField.optional().describe("Format YYYY-MM, default bulan berjalan") }),
    },
    async ({ month }, ctx) => {
      const token = getToken(ctx);
      const snapshot = await fetchFullSnapshot((path) => workerFetch(token, path));
      const result = summarizeBudgets(snapshot, month ?? currentMonthWib());
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );
}

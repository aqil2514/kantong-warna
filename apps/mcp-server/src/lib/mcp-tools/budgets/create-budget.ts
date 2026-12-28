import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getToken, newId } from "@/lib/mcp-context";
import { workerFetch } from "@/lib/worker-client";
import { fetchFullSnapshot } from "@/lib/sync-snapshot/entities";
import { assertBudgetRules, budgetPayload, currentMonthWib, monthField } from "./shared";

export function registerCreateBudget(server: McpServer) {
  server.registerTool(
    "create_budget",
    {
      title: "Tambah Anggaran",
      description:
        "Tambah Anggaran baru (nama + batas nominal), tiap bulan atau sekali pakai. categoryIds = kategori pengeluaran yang otomatis masuk anggaran ini; satu kategori hanya boleh jadi bawaan satu anggaran. Transaksi yang sudah ada TIDAK ikut dimasukkan.",
      inputSchema: z.object({
        name: z.string(),
        kind: z.enum(["monthly", "once"]).describe("monthly = tiap bulan, once = sekali pakai"),
        amount: z.number().positive().describe("Batas anggaran"),
        categoryIds: z.array(z.string()).optional().describe("Kategori bawaan, boleh kosong"),
        month: monthField.optional().describe("Bulan batas mulai berlaku, default bulan berjalan"),
      }),
    },
    async ({ name, kind, amount, categoryIds = [], month }, ctx) => {
      const token = getToken(ctx);
      const snapshot = await fetchFullSnapshot((path) => workerFetch(token, path));
      assertBudgetRules(snapshot, { name, kind, amount, categoryIds });

      const result = await workerFetch(token, "/budgets/push", {
        method: "POST",
        body: budgetPayload({ id: newId(), name, kind, categoryIds }, [
          { month: month ?? currentMonthWib(), amount, oneMonth: false },
        ]),
      });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );
}

import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { changeLimit, limitForMonth } from "@/lib/budget-rules";
import { getToken } from "@/lib/mcp-context";
import { workerFetch } from "@/lib/worker-client";
import { fetchFullSnapshot } from "@/lib/sync-snapshot/entities";
import { assertBudgetRules, budgetPayload, currentMonthWib, monthField } from "./shared";

export function registerUpdateBudget(server: McpServer) {
  server.registerTool(
    "update_budget",
    {
      title: "Ubah Anggaran",
      description:
        "Ubah Anggaran berdasarkan ID. Field yang tidak diisi tetap. Mengisi categoryIds MENGGANTI SELURUH kategori bawaan. amount berlaku mulai `month` (bulan sebelumnya tetap), atau hanya di `month` kalau oneMonth=true.",
      inputSchema: z.object({
        budgetId: z.string(),
        name: z.string().optional(),
        kind: z.enum(["monthly", "once"]).optional(),
        categoryIds: z.array(z.string()).optional().describe("Mengganti SELURUH kategori bawaan kalau diisi"),
        amount: z.number().positive().optional().describe("Batas baru"),
        month: monthField.optional().describe("Bulan batas baru mulai berlaku, default bulan berjalan"),
        oneMonth: z.boolean().optional().describe("true = batas baru hanya untuk `month` (anggaran tiap bulan)"),
      }),
    },
    async ({ budgetId, name, kind, categoryIds, amount, month = currentMonthWib(), oneMonth = false }, ctx) => {
      const token = getToken(ctx);
      const snapshot = await fetchFullSnapshot((path) => workerFetch(token, path));
      // Anggaran terhapus tidak boleh ikut: push dengan id-nya akan menghidupkannya lagi.
      const existing = snapshot.budgets.find((b) => b.id === budgetId && b.deletedAt === null);
      if (!existing) {
        return { content: [{ type: "text", text: `Anggaran dengan id ${budgetId} tidak ditemukan.` }] };
      }

      const next = {
        id: budgetId,
        name: name ?? existing.name,
        kind: kind ?? existing.kind,
        categoryIds: categoryIds ?? existing.categoryIds,
      };
      const current = limitForMonth(existing.limits, month);
      assertBudgetRules(snapshot, { ...next, amount: amount ?? current });

      // Sama dengan form anggaran di aplikasi: sekali pakai hanya punya satu batas.
      let limits = existing.limits;
      if (next.kind === "once") {
        limits = [{ month: existing.limits[0]?.month ?? month, amount: amount ?? current, oneMonth: false }];
      } else if (amount !== undefined && amount !== current) {
        limits = changeLimit(existing.limits, month, amount, oneMonth);
      }

      const result = await workerFetch(token, "/budgets/push", { method: "POST", body: budgetPayload(next, limits) });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );
}

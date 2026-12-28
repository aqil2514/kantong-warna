import { useCallback } from "react";
import { useDatabase } from "@/lib/database";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { loadBudgetOverview, loadCategoryNodes, type BudgetOverview } from "@/shared/budgets/budget-store";

export type CategoryName = { id: string; name: string; type: string; parent_id: string | null; is_active: number };

export type BudgetData = {
  overview: BudgetOverview;
  categories: CategoryName[];
  nodes: Awaited<ReturnType<typeof loadCategoryNodes>>;
};

const EMPTY: BudgetData = { overview: { items: [], unassigned: { count: 0, total: 0 } }, categories: [], nodes: [] };

/** Anggaran dan kategorinya untuk satu bulan, dimuat ulang tiap layar kembali fokus atau `version` naik. */
export function useBudgetData(month: string, version = 0) {
  const db = useDatabase();
  const fetcher = useCallback(async (): Promise<BudgetData> => {
    const [overview, categories, nodes] = await Promise.all([
      loadBudgetOverview(db, month),
      db.getAllAsync<CategoryName>(
        "SELECT id, name, type, parent_id, is_active FROM categories ORDER BY name COLLATE NOCASE"
      ),
      loadCategoryNodes(db),
    ]);
    return { overview, categories, nodes };
  }, [db, month]);

  return useReportQuery(`budgets|${month}|${version}`, fetcher, EMPTY);
}

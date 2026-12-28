import { useCallback } from "react";
import { useDatabase } from "@/lib/database";
import { useReportQuery } from "@/features/reports/shared/use-report-query";

export type CategoryShortcut = { id: string; name: string };
export type AccountShortcut = { id: string; name: string; icon: string | null; color: string | null };

const NO_CATEGORIES: CategoryShortcut[] = [];
const NO_ACCOUNTS: AccountShortcut[] = [];

// Kategori yang bisa dipilih langsung (tanpa anak), yang paling sering dipakai lebih dulu.
export function useCategoryShortcuts(type: "income" | "expense") {
  const db = useDatabase();
  const fetcher = useCallback(
    () =>
      db.getAllAsync<CategoryShortcut>(
        `SELECT c.id, c.name FROM categories c
         WHERE c.type = ? AND c.is_active = 1
           AND NOT EXISTS (SELECT 1 FROM categories child WHERE child.parent_id = c.id)
         ORDER BY (SELECT COUNT(*) FROM transactions t WHERE t.category_id = c.id) DESC, c.name ASC`,
        [type]
      ),
    [db, type]
  );
  return useReportQuery(`categories|${type}`, fetcher, NO_CATEGORIES);
}

// Akun aktif, kas/bank yang paling sering dipakai lebih dulu.
export function useAccountShortcuts() {
  const db = useDatabase();
  const fetcher = useCallback(
    () =>
      db.getAllAsync<AccountShortcut>(
        `SELECT a.id, a.name, a.icon, a.color FROM accounts a
         WHERE a.is_active = 1
         ORDER BY (a.account_type = 'cash') DESC,
           (SELECT COUNT(*) FROM transactions t WHERE t.account_id = a.id OR t.transfer_account_id = a.id) DESC,
           a.name ASC`
      ),
    [db]
  );
  return useReportQuery("accounts", fetcher, NO_ACCOUNTS);
}

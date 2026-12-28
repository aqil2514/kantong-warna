import { useEffect, useState } from "react";
import { useDatabase } from "@/lib/database";

// Nama akun atau kategori untuk id yang tersimpan di form.
export function useRowName(table: "accounts" | "categories", id: string | null) {
  const db = useDatabase();
  const [row, setRow] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!id) return;
    db.getFirstAsync<{ name: string }>(`SELECT name FROM ${table} WHERE id = ?`, [id]).then((found) => {
      if (!cancelled && found) setRow({ id, name: found.name });
    });
    return () => {
      cancelled = true;
    };
  }, [db, table, id]);

  return row && row.id === id ? row.name : null;
}

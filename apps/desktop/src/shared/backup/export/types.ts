export type Cell = string | number | null;

/** Satu lembar: baris pertama adalah judul kolom. */
export type Sheet = { name: string; rows: Cell[][] };

export type ExportFormat = "xlsx" | "csv";
export type ExportPeriod = "month" | "year" | "all";

export type ExportOptions = {
  format: ExportFormat;
  period: ExportPeriod;
  includeBalances: boolean;
  includeDebts: boolean;
};

export type Query = <T>(sql: string, params: string[]) => Promise<T[]>;

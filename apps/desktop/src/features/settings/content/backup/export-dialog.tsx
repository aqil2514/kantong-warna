"use client";

import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";

import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getDb } from "@/lib/db";
import { writeExportFile } from "@/shared/backup/backup-api";
import { buildExport } from "@/shared/backup/export/build-export";
import type { ExportFormat, ExportOptions, ExportPeriod, Query } from "@/shared/backup/export/types";
import { errorText } from "./use-backup";

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "csv", label: "CSV" },
];
const PERIODS: { value: ExportPeriod; label: string }[] = [
  { value: "month", label: "Bulan ini" },
  { value: "year", label: "Tahun ini" },
  { value: "all", label: "Semua" },
];

export function ExportDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [options, setOptions] = useState<ExportOptions>({
    format: "xlsx",
    period: "year",
    includeBalances: true,
    includeDebts: false,
  });
  const update = (changes: Partial<ExportOptions>) => setOptions((current) => ({ ...current, ...changes }));

  async function handleExport() {
    setIsExporting(true);
    try {
      const db = await getDb();
      const query: Query = (sql, params) => db.select(sql, params);
      const file = await buildExport(query, options);
      const path = await save({
        defaultPath: file.fileName,
        filters: [{ name: options.format === "csv" ? "CSV" : "Excel", extensions: [options.format] }],
      });
      if (!path) return;
      await writeExportFile(path, file.bytes);
      toast.success("File ekspor tersimpan");
      setIsOpen(false);
    } catch (error) {
      toast.error(`Gagal mengekspor: ${errorText(error)}`);
    } finally {
      setIsExporting(false);
    }
  }

  const include = (key: "includeBalances" | "includeDebts", label: string) => (
    <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
      <Checkbox
        className="size-5"
        checked={options.format === "xlsx" && options[key]}
        disabled={options.format === "csv"}
        onCheckedChange={(checked) => update({ [key]: checked === true })}
      />
      {label}
    </label>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>Ekspor...</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ekspor data</DialogTitle>
          <DialogDescription>Untuk dibaca di luar aplikasi. Bukan cadangan, tidak bisa dipulihkan.</DialogDescription>
        </DialogHeader>
        <SegmentedControl label="Format" options={FORMATS} value={options.format} onChange={(format) => update({ format })} fullWidth />
        <SegmentedControl label="Periode" options={PERIODS} value={options.period} onChange={(period) => update({ period })} fullWidth />
        <div>
          <p className="text-muted-foreground text-xs font-bold">Isi file</p>
          <p className="py-2 text-sm font-semibold">Transaksi (selalu ikut)</p>
          {include("includeBalances", "Saldo per akun")}
          {include("includeDebts", "Utang piutang")}
          {options.format === "csv" && <p className="text-muted-foreground text-[13px]">CSV hanya memuat transaksi.</p>}
        </div>
        <Button type="button" onClick={handleExport} disabled={isExporting}>
          {isExporting ? "Menyiapkan..." : "Ekspor"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

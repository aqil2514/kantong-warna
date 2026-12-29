"use client";

import { useState } from "react";
import { Download, FileArchive, FolderOpen, ShieldCheck, Upload } from "lucide-react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { toast } from "sonner";

import { SegmentedControl } from "@/components/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { KEEP_OPTIONS } from "@/shared/backup/backup-settings";
import { SectionCard } from "../section-card";
import { ExportDialog } from "./export-dialog";
import { describeBackup, formatBackupTime, REASON_LABELS } from "./format-backup";
import { RestoreDialog } from "./restore-dialog";
import { useBackup } from "./use-backup";

const KEEP = KEEP_OPTIONS.map((value) => ({ value: String(value), label: String(value) }));

export function BackupSection() {
  const backup = useBackup();
  const [isExportOpen, setIsExportOpen] = useState(false);
  const latest = backup.backups[0];
  const settings = backup.settings;

  async function reveal() {
    if (!latest) return;
    try {
      await revealItemInDir(latest.path);
    } catch {
      toast.error("Folder cadangan tidak bisa dibuka");
    }
  }

  return (
    <>
      <Card className="bg-navy text-white">
        <CardContent className="flex flex-wrap items-center gap-4">
          <ShieldCheck className="bg-mint size-13 shrink-0 rounded-2xl p-3" />
          <div className="min-w-48 flex-1">
            <p className="text-sm opacity-75">Cadangan terakhir</p>
            <p className="text-2xl font-extrabold">{latest ? formatBackupTime(latest.createdAt) : "Belum ada"}</p>
            {latest && <p className="text-sm opacity-80">{describeBackup(latest)}</p>}
          </div>
          <Button type="button" variant="secondary" onClick={backup.create} disabled={backup.isCreating || !settings}>
            <Download />
            {backup.isCreating ? "Mencadangkan..." : "Cadangkan sekarang"}
          </Button>
        </CardContent>
      </Card>

      <SectionCard title="Cadangan otomatis">
        <label className="flex min-h-11 items-center gap-3">
          <span className="flex-1">
            <span className="block text-sm font-bold">Cadangkan sendiri</span>
            <span className="text-muted-foreground block text-[13px]">Saat aplikasi dibuka, paling sering sekali sehari.</span>
          </span>
          <Switch checked={settings?.auto ?? false} disabled={!settings} onCheckedChange={(auto) => backup.update({ auto })} />
        </label>
        <div className="flex flex-wrap items-center gap-3 border-t pt-3">
          <div className="min-w-48 flex-1">
            <p className="text-sm font-bold">Folder tujuan</p>
            <p className="text-muted-foreground text-[13px] break-all">{backup.activeFolder ?? "Memuat..."}</p>
          </div>
          <Button type="button" variant="outline" onClick={backup.pickFolder}>
            <FolderOpen />
            Ganti folder
          </Button>
          {settings?.folder && (
            <Button type="button" variant="ghost" onClick={() => backup.update({ folder: null })}>
              Pakai default
            </Button>
          )}
        </div>
        {settings && !settings.folder && (
          <p className="bg-accent rounded-xl px-3 py-2 text-[13px]">
            Folder bawaan ada di komputer ini. Pilih folder Google Drive atau OneDrive supaya cadangan tetap ada kalau
            komputernya rusak.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t pt-3">
          <div className="min-w-48 flex-1">
            <p className="text-sm font-bold">Simpan berapa banyak</p>
            <p className="text-muted-foreground text-[13px]">
              Cadangan otomatis paling lama dihapus sendiri. Cadangan manual tidak dihapus.
            </p>
          </div>
          <SegmentedControl
            label="Jumlah cadangan disimpan"
            options={KEEP}
            value={String(settings?.keep ?? KEEP_OPTIONS[0])}
            onChange={(value) => backup.update({ keep: Number(value) })}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Riwayat"
        action={
          <>
            <Button type="button" variant="ghost" size="sm" onClick={reveal} disabled={!latest}>
              <FolderOpen />
              Buka folder
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={backup.pickBackupFile}>
              <Upload />
              Pulihkan dari file lain
            </Button>
          </>
        }
      >
        {backup.backups.length === 0 && (
          <p className="text-muted-foreground text-sm">{backup.isLoading ? "Memuat..." : "Belum ada cadangan di folder ini."}</p>
        )}
        <ul className="divide-y">
          {backup.backups.map((item) => (
            <li key={item.path} className="flex flex-wrap items-center gap-3 py-2">
              <FileArchive className="text-muted-foreground size-5 shrink-0" />
              <div className="min-w-48 flex-1">
                <p className="text-sm font-bold">{formatBackupTime(item.createdAt)}</p>
                <p className="text-muted-foreground text-[13px]">{describeBackup(item)}</p>
              </div>
              <Badge variant="secondary">{REASON_LABELS[item.reason] ?? item.reason}</Badge>
              <Button type="button" variant="outline" size="sm" onClick={() => backup.preview(item.path)}>
                Pulihkan
              </Button>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard
        title="Ekspor ke Excel atau CSV"
        action={
          <Button type="button" variant="outline" onClick={() => setIsExportOpen(true)}>
            Ekspor...
          </Button>
        }
      >
        <p className="text-muted-foreground text-sm">Untuk dibaca di luar aplikasi.</p>
      </SectionCard>

      <ExportDialog open={isExportOpen} onOpenChange={setIsExportOpen} />
      <RestoreDialog
        inspection={backup.inspection}
        isRestoring={backup.isRestoring}
        onCancel={backup.closeInspection}
        onConfirm={backup.restore}
      />
    </>
  );
}

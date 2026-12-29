import { Directory } from "expo-file-system";
import type { ExportFile } from "@/shared/backup/export/build-export";
import type { ExportFormat } from "@/shared/backup/export/types";
import { writeToFolder } from "@/shared/backup/storage";

const MIME: Record<ExportFormat, string> = {
  csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Menyimpan file ekspor ke folder yang dipilih. `false` kalau pemilihan folder dibatalkan. */
export async function saveExportFile({ fileName, bytes }: ExportFile, format: ExportFormat): Promise<boolean> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch {
    return false;
  }
  writeToFolder(folder.uri, fileName, bytes, MIME[format]);
  return true;
}

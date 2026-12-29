import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import type { ExportFile } from "@/shared/backup/export/build-export";
import type { ExportFormat } from "@/shared/backup/export/types";
import { writeToFolder } from "@/shared/backup/storage";

const MIME: Record<ExportFormat, string> = {
  csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Menulis file ekspor ke cache lalu membuka lembar bagikan Android. */
export async function shareExportFile({ fileName, bytes }: ExportFile, format: ExportFormat) {
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(bytes);
  await shareAsync(file.uri, { mimeType: MIME[format], dialogTitle: "Bagikan file ekspor" });
}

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

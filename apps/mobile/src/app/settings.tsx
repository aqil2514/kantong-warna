import { useCallback, useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "@/components/pill-button";
import { ScreenHeader } from "@/components/screen-header";
import { useDatabase } from "@/lib/database";
import { AppUpdateSection } from "@/shared/app-update";
import {
  clearSyncToken,
  enqueueAllRows,
  flushPushQueue,
  getSyncState,
  getSyncToken,
  runAttachmentPull,
  runPull,
  setSyncToken,
  useCloudSync,
  setWorkerUrl,
} from "@/shared/cloud-sync";
import type { SyncSnapshot } from "@/shared/cloud-sync/sync-controller";
import { workerRequest } from "@/shared/cloud-sync/worker-client";

type Status = { pending: number; rejected: number };
type RejectedEntry = { table_name: string; direction: string; total: number; reason: string; sample: string };
type FailedEntry = { id: number; table_name: string; row_id: string; attempts: number; last_error: string };

function statusTitle(snapshot: SyncSnapshot, pending: number): string {
  if (snapshot.status === "off") return "Belum aktif";
  if (snapshot.status === "syncing") return "Menyinkronkan…";
  if (snapshot.status === "error") return "Gagal sync";
  if (pending > 0) return `${pending} menunggu`;
  return snapshot.lastSyncAt ? "Tersinkron" : "Siap sync";
}

function statusLabel(snapshot: SyncSnapshot): string {
  if (snapshot.status === "off") return "Sync otomatis mati (URL dan token belum diisi).";
  if (snapshot.status === "syncing") return "Sedang mengirim dan menarik data.";
  if (snapshot.status === "error") return `${snapshot.lastError ?? "Penyebab tidak diketahui"}. Dicoba lagi otomatis.`;
  const last = snapshot.lastSyncAt
    ? `Terakhir ${new Date(snapshot.lastSyncAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
    : "Belum pernah sync";
  return `${last} · otomatis saat app dibuka dan setelah ada perubahan`;
}

function StatTile({ value, label, warn }: { value: number; label: string; warn?: boolean }) {
  return (
    <View className="flex-1 rounded-[18px] bg-white px-3.5 py-2.5">
      <Text className={`text-xl font-extrabold ${warn && value > 0 ? "text-amber-700" : "text-neutral-900"}`}>{value}</Text>
      <Text className="text-[11px] text-neutral-600">{label}</Text>
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Text className="text-[15px] font-extrabold text-neutral-900">{children}</Text>;
}

const INPUT_CLASS = "h-11 rounded-2xl bg-neutral-50 px-3.5 py-0 text-[13px] text-neutral-900";

export default function SettingsPage() {
  const db = useDatabase();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { snapshot, reloadConfig, refreshPending, markSynced } = useCloudSync();
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Status>({ pending: 0, rejected: 0 });
  const [failed, setFailed] = useState<FailedEntry[]>([]);
  const [rejectedGroups, setRejectedGroups] = useState<RejectedEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    const pending = await db.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM cloud_sync_queue");
    const rejected = await db.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM cloud_sync_rejected_log");
    setStatus({ pending: pending?.total ?? 0, rejected: rejected?.total ?? 0 });
    setRejectedGroups(
      await db.getAllAsync<RejectedEntry>(
        `SELECT table_name, direction, COUNT(*) AS total, reason, MIN(row_id) AS sample
         FROM cloud_sync_rejected_log GROUP BY table_name, direction, reason ORDER BY total DESC LIMIT 15`
      )
    );
    setFailed(
      await db.getAllAsync<FailedEntry>(
        "SELECT id, table_name, row_id, attempts, last_error FROM cloud_sync_queue WHERE last_error IS NOT NULL ORDER BY id LIMIT 20"
      )
    );
  }, [db]);

  // Dibaca ulang tiap layar ini tampil: memulihkan cadangan melepas URL Worker, dan isian lama
  // tidak boleh menyalakan sync lagi tanpa sengaja.
  useFocusEffect(
    useCallback(() => {
      async function load() {
        const state = await getSyncState(db);
        setUrl(state.workerUrl ?? "");
        setToken((await getSyncToken()) ?? "");
        await refreshStatus();
      }
      load();
    }, [db, refreshStatus])
  );

  async function save() {
    const trimmedUrl = url.trim();
    const trimmedToken = token.trim();
    await setWorkerUrl(db, trimmedUrl || null);
    if (trimmedToken) await setSyncToken(trimmedToken);
    else await clearSyncToken();
    reloadConfig();
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      Alert.alert("Gagal", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
      await refreshStatus();
      await refreshPending();
    }
  }

  const credentials = () => {
    const workerUrl = url.trim();
    const bearer = token.trim();
    if (!workerUrl || !bearer) throw new Error("URL Worker dan token wajib diisi.");
    return { workerUrl, token: bearer };
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Pengaturan" />
        <KeyboardAwareScrollView
          className="flex-1"
          // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
          contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: insets.bottom + 28 }}
          keyboardShouldPersistTaps="handled"
          bottomOffset={20}
        >
          <View className="rounded-[26px] bg-navy px-[18px] py-4">
            <Text className="text-xs text-neutral-300">Sinkronisasi cloud</Text>
            <Text className="mt-0.5 text-[22px] font-extrabold text-white">{statusTitle(snapshot, status.pending)}</Text>
            <Text className="mb-3 text-xs text-neutral-300">{statusLabel(snapshot)}</Text>
            <PillButton
              label="Sync sekarang"
              variant="light"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await save();
                  const sent = await flushPushQueue(db, credentials(), undefined, undefined, { includeExhausted: true });
                  if (sent.aborted) {
                    Alert.alert("Berhenti", "Jaringan bermasalah saat mengirim; penarikan dibatalkan.");
                    return;
                  }
                  const pulled = await runPull(db, credentials());
                  const attachments = await runAttachmentPull(db, credentials());
                  await markSynced();
                  Alert.alert(
                    "Selesai",
                    `Terkirim ${sent.sent}, gagal ${sent.failed}. Ditarik ${pulled.applied}, ditolak ${pulled.rejected}, dilewati ${pulled.skipped}${
                      pulled.checkpointAdvanced ? "" : " (checkpoint tidak maju, akan dicoba ulang)"
                    }. Lampiran: ${attachments.applied} masuk, ${attachments.rejected} gagal, ${attachments.skipped} dilewati.`
                  );
                })
              }
            />
          </View>

          <View className="flex-row gap-2">
            <StatTile value={status.pending} label="Menunggu dikirim" />
            <StatTile value={status.rejected} label="Ditolak atau dilewati" warn />
          </View>

          {rejectedGroups.length > 0 && (
            <View className="gap-2 rounded-[22px] bg-amber-50 px-4 py-3">
              <Text className="text-[13px] font-extrabold text-amber-800">Ditolak, per alasan</Text>
              {rejectedGroups.map((group) => (
                <View key={`${group.table_name}-${group.direction}-${group.reason}`}>
                  <Text className="text-xs text-neutral-900">
                    {group.table_name} · {group.direction} · {group.total} baris · contoh {group.sample.slice(0, 8)}
                  </Text>
                  <Text className="text-xs text-amber-800">{group.reason}</Text>
                </View>
              ))}
            </View>
          )}

          {failed.length > 0 && (
            <View className="gap-2 rounded-[22px] bg-red-50 px-4 py-3">
              <Text className="text-[13px] font-extrabold text-red-700">Entry gagal</Text>
              {failed.map((entry) => (
                <View key={entry.id}>
                  <Text className="text-xs text-neutral-900">
                    {entry.table_name} · {entry.row_id.slice(0, 8)} · percobaan {entry.attempts}
                  </Text>
                  <Text className="text-xs text-red-700">{entry.last_error}</Text>
                </View>
              ))}
            </View>
          )}

          <SectionTitle>Data</SectionTitle>
          <PillButton label="Cadangan, pulihkan, dan ekspor" onPress={() => router.push("/backup")} />

          <SectionTitle>Koneksi</SectionTitle>
          <View className="gap-2.5 rounded-[22px] bg-white p-3.5">
            <View className="gap-1">
              <Text className="text-xs font-bold text-neutral-600">URL Worker</Text>
              <TextInput
                accessibilityLabel="URL Worker"
                value={url}
                onChangeText={setUrl}
                placeholder="https://nama-worker.workers.dev"
                placeholderTextColor="#77758F"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                className={INPUT_CLASS}
              />
            </View>
            <View className="gap-1">
              <Text className="text-xs font-bold text-neutral-600">Token</Text>
              <TextInput
                accessibilityLabel="Token"
                value={token}
                onChangeText={setToken}
                placeholder="Token sync (sama dengan token desktop)"
                placeholderTextColor="#77758F"
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                className={INPUT_CLASS}
              />
            </View>
            <Text className="text-[11px] text-neutral-600">Token disimpan terenkripsi di perangkat ini, tidak ikut database.</Text>
            <PillButton
              label="Simpan"
              variant="primary"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await save();
                  Alert.alert("Tersimpan", "Pengaturan sync disimpan.");
                })
              }
            />
            <PillButton
              label="Tes koneksi"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await save();
                  await workerRequest(credentials(), "/auth/verify");
                  Alert.alert("Berhasil", "Worker dapat dijangkau dan token diterima.");
                })
              }
            />
          </View>

          <SectionTitle>Lanjutan</SectionTitle>
          <View className="gap-2">
            <PillButton
              label="Kirim sekarang"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await save();
                  const result = await flushPushQueue(db, credentials(), undefined, undefined, { includeExhausted: true });
                  if (!result.aborted) await markSynced();
                  Alert.alert(
                    "Selesai",
                    `Terkirim ${result.sent}, gagal ${result.failed}${result.aborted ? " (berhenti: jaringan bermasalah)" : ""}.`
                  );
                })
              }
            />
            <PillButton
              label="Antrekan semua data"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  "Antrekan SEMUA data?",
                  "Ini memasukkan setiap baris di HP ke antrean kirim, termasuk data yang baru ditarik dari cloud (bisa ribuan baris, dan hampir semuanya akan diabaikan Worker). Biasanya hanya perlu SEKALI untuk data yang dibuat sebelum sync aktif. Lanjutkan?",
                  [
                    { text: "Batal", style: "cancel" },
                    {
                      text: "Antrekan",
                      onPress: () =>
                        run(async () => {
                          const added = await enqueueAllRows(db);
                          Alert.alert("Selesai", `${added} baris ditambahkan ke antrean. Tekan Sync sekarang untuk mengirim.`);
                        }),
                    },
                  ]
                )
              }
            />
            {failed.length > 0 && (
              <PillButton
                label="Buang entry gagal dari antrean"
                variant="danger"
                disabled={busy}
                onPress={() =>
                  Alert.alert(
                    "Buang entry gagal?",
                    "Entry yang gagal terus akan dihapus dari antrean dan tidak dikirim lagi. Data lokalnya tetap ada di HP, hanya tidak disinkronkan ke cloud. Lanjutkan?",
                    [
                      { text: "Batal", style: "cancel" },
                      {
                        text: "Buang",
                        style: "destructive",
                        onPress: () =>
                          run(async () => {
                            await db.withTransactionAsync(async () => {
                              await db.runAsync(
                                `DELETE FROM cloud_sync_rejected_log WHERE direction = 'push' AND EXISTS (
                                   SELECT 1 FROM cloud_sync_queue q WHERE q.last_error IS NOT NULL
                                     AND q.table_name = cloud_sync_rejected_log.table_name AND q.row_id = cloud_sync_rejected_log.row_id)`
                              );
                              await db.runAsync("DELETE FROM cloud_sync_queue WHERE last_error IS NOT NULL");
                            });
                          }),
                      },
                    ]
                  )
                }
              />
            )}
          </View>

          <AppUpdateSection />
        </KeyboardAwareScrollView>
      </View>
    </>
  );
}

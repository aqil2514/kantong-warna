import { useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetTextInput, BottomSheetView } from "@gorhom/bottom-sheet";
import { PillButton } from "@/components/pill-button";
import { SheetModal } from "@/components/sheet-modal";
import { BudgetTile } from "@/features/budgets/budget-tile";
import { bumpDataVersion } from "@/lib/data-version";
import { useDatabase } from "@/lib/database";
import { dismissAutoNotice, undoAutoRecorded, useAutoNotice } from "@/shared/recurring/auto-recurring";
import { dueItems, dueLabel, localDate, shortDate, type DueItem } from "@/shared/recurring/recurring-rules";
import { recordOccurrence, skipOccurrence } from "@/shared/recurring/recurring-store";

import { AMOUNT_CLASS, signedAmount, useRecurringData, type RecurringData } from "./use-recurring-data";

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

function accountLabel(item: DueItem, accounts: RecurringData["accounts"]) {
  const name = (id: string | null) => accounts.find((account) => account.id === id)?.name ?? "?";
  const { rule } = item;
  return rule.type === "transfer" ? `${name(rule.accountId)} → ${name(rule.transferAccountId)}` : name(rule.accountId);
}

function AutoNotice() {
  const db = useDatabase();
  const { recorded, errors } = useAutoNotice();
  if (recorded.length === 0 && errors.length === 0) return null;

  return (
    <View className="gap-1 rounded-[22px] bg-emerald-50 px-4 py-3">
      {recorded.length > 0 && (
        <>
          <Text className="text-sm font-extrabold text-neutral-900">{recorded.length} transaksi dicatat otomatis</Text>
          <Text className="text-[11px] text-neutral-600">{[...new Set(recorded.map((item) => item.note))].join(", ")}</Text>
        </>
      )}
      {errors.map((message) => (
        <Text key={message} className="text-xs text-red-700">
          {message}
        </Text>
      ))}
      <View className="flex-row justify-end gap-2 pt-1">
        {recorded.length > 0 && (
          <Pressable
            accessibilityRole="button"
            className="h-9 justify-center px-3"
            onPress={() => undoAutoRecorded(db).catch((error) => Alert.alert("Gagal membatalkan", errorText(error)))}
          >
            <Text className="text-xs font-bold text-neutral-600">Batalkan</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" className="h-9 justify-center rounded-full bg-white px-4" onPress={dismissAutoNotice}>
          <Text className="text-xs font-bold text-navy">Oke</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Jatuh tempo yang menunggu dicatat, plus pemberitahuan pencatatan otomatis. Kosong = tidak tampil. */
export function DueCard({ showAll = true }: { showAll?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useDatabase();
  const { data } = useRecurringData();
  const sheet = useRef<BottomSheetModal>(null);
  const [selected, setSelected] = useState<DueItem | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const today = localDate();
  const items = dueItems(data.rules, today);

  function open(item: DueItem) {
    setSelected(item);
    setAmount(String(item.rule.amount));
    sheet.current?.present();
  }

  async function act(action: "record" | "skip") {
    if (!selected || busy) return;
    setBusy(true);
    try {
      if (action === "record") {
        await recordOccurrence(db, selected.rule.id, selected.date, Number(amount));
      } else {
        await skipOccurrence(db, selected.rule.id, selected.date);
      }
      sheet.current?.dismiss();
      bumpDataVersion();
    } catch (error) {
      Alert.alert("Gagal", errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-3">
      <AutoNotice />
      {items.length > 0 && (
        <View className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-[15px] font-extrabold text-neutral-900">Menunggu dicatat</Text>
            {showAll && (
              <Pressable accessibilityRole="button" onPress={() => router.push("/recurring" as Href)}>
                <Text className="text-xs font-bold text-neutral-600">Semua jadwal</Text>
              </Pressable>
            )}
          </View>
          <View className="rounded-[22px] border-2 border-amber-300 bg-white px-3.5 py-1">
            {items.map((item) => (
              <Pressable
                key={item.rule.id}
                accessibilityRole="button"
                onPress={() => open(item)}
                className="flex-row items-center gap-3 py-2"
              >
                <BudgetTile id={item.rule.id} name={item.rule.note} />
                <View className="flex-1">
                  <Text className="text-sm font-extrabold text-neutral-900" numberOfLines={1}>
                    {item.rule.note}
                  </Text>
                  <Text className={`text-[11px] ${item.date < today ? "text-red-700" : "text-neutral-600"}`} numberOfLines={1}>
                    {accountLabel(item, data.accounts)} · {dueLabel(item.date, today)}
                    {item.more > 0 ? ` · ${item.more} lagi` : ""}
                  </Text>
                </View>
                <Text className={`text-sm font-extrabold ${AMOUNT_CLASS[item.rule.type]}`}>
                  {signedAmount(item.rule.type, item.rule.amount)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <SheetModal
        ref={sheet}
        keyboardBehavior="interactive"
        backdropComponent={(props) => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />}
      >
        <BottomSheetView style={{ gap: 10, paddingHorizontal: 18, paddingBottom: insets.bottom + 16 }}>
          {selected && (
            <>
              <Text className="text-lg font-extrabold text-neutral-900">Catat {selected.rule.note}?</Text>
              <View className="items-center rounded-2xl bg-neutral-100 px-3 py-2">
                <Text className="text-xs font-bold text-neutral-600">Nominal kali ini · ketuk untuk ubah</Text>
                <BottomSheetTextInput
                  accessibilityLabel="Nominal"
                  value={amount}
                  onChangeText={(value) => setAmount(value.replace(/\D/g, ""))}
                  keyboardType="number-pad"
                  style={{ fontSize: 30, fontWeight: "800", color: "#24223F", textAlign: "center", minWidth: 200 }}
                />
                {Number(amount) !== selected.rule.amount && (
                  <Text className="text-[11px] text-neutral-600">
                    Biasanya {signedAmount(selected.rule.type, selected.rule.amount)}
                  </Text>
                )}
              </View>
              <Text className="text-center text-xs text-neutral-600">
                {accountLabel(selected, data.accounts)} · dicatat pada {shortDate(selected.date, today)}
              </Text>
              <PillButton label="Catat" variant="primary" disabled={busy || !(Number(amount) > 0)} onPress={() => act("record")} />
              <PillButton label="Lewati kali ini" disabled={busy} onPress={() => act("skip")} />
            </>
          )}
        </BottomSheetView>
      </SheetModal>
    </View>
  );
}

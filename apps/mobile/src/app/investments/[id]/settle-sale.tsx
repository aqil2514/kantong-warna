import { useCallback, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { BaseForm } from "@/components/forms/base-form";
import { FormFieldSelect } from "@/components/forms/form-fields";
import { ScreenHeader } from "@/components/screen-header";
import { useDatabase } from "@/lib/database";
import { formatCurrency, formatCurrencyPrecise } from "@/lib/utils";
import { formatSignedCurrency, formatUnit } from "@/features/investments/content/pl";
import {
  settleSaleFormSchema,
  type SettleSaleFormOutput,
  type SettleSaleFormValues,
} from "@/features/investments/form/schema";
import { getAverageCostPerUnit, settleInvestmentSale } from "@/shared/investments";

type PendingSale = { unit: number; pricePerUnit: number; unitLabel: string; averageCost: number };

const DEFAULT_VALUES: SettleSaleFormValues = { cash_account_id: "" };

export default function SettleInvestmentSalePage() {
  const { id, saleId } = useLocalSearchParams<{ id: string; saleId: string }>();
  const router = useRouter();
  const db = useDatabase();
  const [isPending, setIsPending] = useState(false);
  const [sale, setSale] = useState<PendingSale | null>(null);
  const [cashAccountOptions, setCashAccountOptions] = useState<{ value: string; label: string }[]>([]);

  // Dimuat ulang tiap fokus; menutup diri kalau barisnya sudah hilang atau sudah settled.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        const row = await db.getFirstAsync<{ unit: number; price_per_unit: number; status: string }>(
          "SELECT unit, price_per_unit, status FROM investment_sales WHERE id = ?",
          [saleId]
        );
        if (!active) return;
        if (!row || row.status !== "pending") {
          router.back();
          return;
        }

        const [account, averageCost, cashRows] = await Promise.all([
          db.getFirstAsync<{ unit_label: string | null }>(
            "SELECT unit_label FROM investment_accounts WHERE account_id = ?",
            [id]
          ),
          getAverageCostPerUnit(db, id),
          db.getAllAsync<{ id: string; name: string }>(
            "SELECT id, name FROM accounts WHERE account_type = 'cash' AND is_active = 1 ORDER BY name COLLATE NOCASE ASC"
          ),
        ]);
        if (!active) return;
        setSale({
          unit: row.unit,
          pricePerUnit: row.price_per_unit,
          unitLabel: account?.unit_label ?? "",
          averageCost,
        });
        setCashAccountOptions(cashRows.map((cash) => ({ value: cash.id, label: cash.name })));
      }

      load();
      return () => {
        active = false;
      };
    }, [db, id, saleId, router])
  );

  async function handleSubmit(values: SettleSaleFormOutput) {
    setIsPending(true);
    try {
      await settleInvestmentSale(db, saleId, values.cash_account_id);
      router.back();
    } catch (error) {
      Alert.alert("Gagal settle", error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setIsPending(false);
    }
  }

  const proceeds = sale ? sale.unit * sale.pricePerUnit : 0;
  const realizedPl = sale ? (sale.pricePerUnit - sale.averageCost) * sale.unit : 0;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {sale ? (
        <BaseForm
          schema={settleSaleFormSchema}
          defaultValues={DEFAULT_VALUES}
          onSubmit={handleSubmit}
          isPending={isPending}
          submitLabel="Settle"
          screenTitle="Settle penjualan"
        >
          {(form) => (
            <>
              <View className="rounded-[26px] bg-navy px-[18px] py-4">
                <Text className="text-xs text-white/70">
                  {formatUnit(sale.unit)} {sale.unitLabel || "unit"} × {formatCurrencyPrecise(sale.pricePerUnit)}
                </Text>
                <Text className="text-3xl font-extrabold text-white">{formatCurrency(proceeds)}</Text>
                <Text className={`text-[13px] font-bold ${realizedPl < 0 ? "text-red-200" : "text-emerald-100"}`}>
                  {realizedPl < 0 ? "Rugi" : "Untung"} {formatSignedCurrency(realizedPl)}
                </Text>
              </View>
              <Text className="text-xs leading-5 text-neutral-600">
                Dihitung dari average cost saat ini ({formatCurrencyPrecise(sale.averageCost)}). Angka final dikunci saat
                disimpan.
              </Text>
              <FormFieldSelect
                form={form}
                name="cash_account_id"
                label="Akun Kas Tujuan"
                placeholder={cashAccountOptions.length === 0 ? "Belum ada akun kas aktif" : "Pilih akun kas"}
                options={cashAccountOptions}
              />
            </>
          )}
        </BaseForm>
      ) : (
        <View className="flex-1 bg-neutral-50">
          <ScreenHeader title="Settle penjualan" />
          <Text className="px-5 text-neutral-500">Memuat...</Text>
        </View>
      )}
    </>
  );
}

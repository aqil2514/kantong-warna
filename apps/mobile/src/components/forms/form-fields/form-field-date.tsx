import { useState, type ReactNode } from "react";
import { Controller, type FieldPath, type FieldValues, type UseFormReturn } from "react-hook-form";
import { Platform, Pressable, Text, View } from "react-native";
// eslint-disable-next-line import/no-named-as-default
import DateTimePicker from "@expo/ui/community/datetime-picker";
import { toLocalDate, toLocalDateTime } from "@/lib/utils/local-datetime";
import { CARD_LABEL_CLASS, useCardStyle } from "../card-style";

type FormFieldDateProps<TFieldValues extends FieldValues> = {
  form: UseFormReturn<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  disabled?: boolean;
  // "date" menyimpan "YYYY-MM-DD" tanpa pemilih jam (periode kategori); default "datetime" menyimpan "YYYY-MM-DDTHH:mm".
  mode?: "datetime" | "date";
  // Mengganti label + kotak isian bawaan dengan pemicu sendiri (mis. chip tanggal di layar tambah transaksi).
  renderTrigger?: (open: () => void, value: Date) => ReactNode;
};

// "YYYY-MM-DD" tanpa jam di-parse JS sebagai UTC, tambah T00:00 supaya dibaca sebagai waktu lokal.
function parseDate(value: string): Date {
  const parsed = new Date(value.length === 10 ? `${value}T00:00` : value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function combineDateAndTime(datePart: Date, timePart: Date): Date {
  const combined = new Date(datePart);
  combined.setHours(timePart.getHours(), timePart.getMinutes(), 0, 0);
  return combined;
}

function formatLabel(date: Date, mode: "datetime" | "date"): string {
  const dateLabel = date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  if (mode === "date") return dateLabel;
  const timeLabel = date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return `${dateLabel}, ${timeLabel}`;
}

export function FormFieldDate<TFieldValues extends FieldValues>({
  form,
  name,
  label,
  disabled,
  mode = "datetime",
  renderTrigger,
}: FormFieldDateProps<TFieldValues>) {
  const [step, setStep] = useState<"closed" | "pick-date" | "pick-time" | "pick-datetime">(
    "closed"
  );
  const [pendingDate, setPendingDate] = useState<Date | null>(null);
  const card = useCardStyle();

  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => {
        const selectedDate = parseDate(field.value ?? "");

        const open = () => setStep(Platform.OS === "android" ? "pick-date" : "pick-datetime");

        return (
          <View className={renderTrigger ? undefined : "gap-2"}>
            {renderTrigger ? (
              renderTrigger(open, selectedDate)
            ) : (
              <>
                <Text className={card ? CARD_LABEL_CLASS : "text-sm font-medium text-neutral-700"}>{label}</Text>
                <Pressable
                  className={
                    card
                      ? "min-h-[46px] justify-center rounded-2xl bg-white px-3.5 disabled:opacity-50"
                      : "rounded-md border border-neutral-300 px-3 py-2 disabled:opacity-50"
                  }
                  disabled={disabled}
                  onPress={open}
                >
                  <Text className={card ? "text-sm font-semibold text-neutral-900" : "text-neutral-900"}>
                    {formatLabel(selectedDate, mode)}
                  </Text>
                </Pressable>
              </>
            )}

            {Platform.OS === "android" && step === "pick-date" && (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                presentation="dialog"
                onValueChange={(_event, date) => {
                  if (mode === "date") {
                    field.onChange(toLocalDate(date));
                    setStep("closed");
                    return;
                  }
                  setPendingDate(date);
                  setStep("pick-time");
                }}
                onDismiss={() => setStep("closed")}
              />
            )}

            {Platform.OS === "android" && step === "pick-time" && (
              <DateTimePicker
                value={pendingDate ?? selectedDate}
                mode="time"
                presentation="dialog"
                onValueChange={(_event, time) => {
                  const base = pendingDate ?? selectedDate;
                  field.onChange(toLocalDateTime(combineDateAndTime(base, time)));
                  setPendingDate(null);
                  setStep("closed");
                }}
                onDismiss={() => {
                  setPendingDate(null);
                  setStep("closed");
                }}
              />
            )}

            {Platform.OS !== "android" && step === "pick-datetime" && (
              <DateTimePicker
                value={selectedDate}
                mode={mode}
                onValueChange={(_event, date) => {
                  field.onChange(mode === "date" ? toLocalDate(date) : toLocalDateTime(date));
                  setStep("closed");
                }}
              />
            )}

            {fieldState.error && (
              <Text className="text-sm text-red-600">{fieldState.error.message}</Text>
            )}
          </View>
        );
      }}
    />
  );
}

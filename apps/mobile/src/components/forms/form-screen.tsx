import type { ReactNode } from "react";
import { View } from "react-native";
import { KeyboardAvoidingView, KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PillButton } from "@/components/pill-button";
import { ScreenHeader } from "@/components/screen-header";
import { CardStyleContext } from "./card-style";

interface FormScreenProps {
  title: string;
  submitLabel: string;
  onSubmit: () => void;
  isPending?: boolean;
  onDelete?: () => void;
  children: ReactNode;
}

// Layar form gaya desain baru: isian bisa digulir, tombol simpan (dan hapus) menempel di bawah.
export function FormScreen({ title, submitLabel, onSubmit, isPending, onDelete, children }: FormScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#F2F1F8" }} behavior="padding">
      <ScreenHeader title={title} />
      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        // `contentContainerClassName` tidak diterapkan di web, jadi pakai style.
        contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        <CardStyleContext.Provider value>{children}</CardStyleContext.Provider>
      </KeyboardAwareScrollView>
      <View
        className="flex-row gap-2.5 rounded-t-3xl bg-white px-5 pt-3.5"
        style={{ paddingBottom: insets.bottom + 14 }}
      >
        {onDelete && <PillButton label="Hapus" variant="danger" onPress={onDelete} />}
        <View className="flex-1">
          <PillButton
            label={isPending ? "Menyimpan..." : submitLabel}
            variant="primary"
            disabled={isPending}
            onPress={onSubmit}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

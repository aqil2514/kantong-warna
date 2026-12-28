import { Pressable, Text, View } from "react-native";
import { Delete } from "lucide-react-native";

type KeyTone = "digit" | "operator" | "utility" | "equals";

const ROWS: { key: string; label: string; tone: KeyTone; name?: string }[][] = [
  [
    { key: "7", label: "7", tone: "digit" },
    { key: "8", label: "8", tone: "digit" },
    { key: "9", label: "9", tone: "digit" },
    { key: "/", label: "÷", tone: "operator", name: "Bagi" },
    { key: "back", label: "", tone: "utility", name: "Hapus angka" },
  ],
  [
    { key: "4", label: "4", tone: "digit" },
    { key: "5", label: "5", tone: "digit" },
    { key: "6", label: "6", tone: "digit" },
    { key: "*", label: "×", tone: "operator", name: "Kali" },
    { key: "clear", label: "AC", tone: "utility", name: "Kosongkan" },
  ],
  [
    { key: "1", label: "1", tone: "digit" },
    { key: "2", label: "2", tone: "digit" },
    { key: "3", label: "3", tone: "digit" },
    { key: "-", label: "−", tone: "operator", name: "Kurang" },
    { key: "00", label: "00", tone: "digit" },
  ],
  [
    { key: "000", label: "000", tone: "digit" },
    { key: "0", label: "0", tone: "digit" },
    { key: ".", label: ",", tone: "digit", name: "Koma" },
    { key: "+", label: "+", tone: "operator", name: "Tambah" },
    { key: "equals", label: "=", tone: "equals", name: "Hitung" },
  ],
];

// Keypad kolom angka (unit/kurs valas): tanpa operator, tombol terakhir pindah ke kolom berikutnya.
const FIELD_ROWS: (typeof ROWS) = [
  [ROWS[0][0], ROWS[0][1], ROWS[0][2], ROWS[0][4]],
  [ROWS[1][0], ROWS[1][1], ROWS[1][2], ROWS[1][4]],
  [ROWS[2][0], ROWS[2][1], ROWS[2][2], { ...ROWS[3][2], tone: "operator" }],
  [ROWS[2][4], ROWS[3][0], ROWS[3][1], { key: "next", label: "✓", tone: "equals", name: "Isi kolom berikutnya" }],
];

const TONE_CLASS: Record<KeyTone, string> = {
  digit: "bg-white active:bg-neutral-100",
  operator: "bg-neutral-100 active:bg-neutral-200",
  utility: "bg-neutral-50 active:bg-neutral-200",
  equals: "bg-navy active:opacity-80",
};

export function Keypad({
  onPress,
  variant = "calculator",
}: {
  onPress: (key: string) => void;
  variant?: "calculator" | "fields";
}) {
  return (
    <View className="gap-1">
      {(variant === "fields" ? FIELD_ROWS : ROWS).map((row, index) => (
        <View key={index} className="flex-row gap-1">
          {row.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={item.name ?? item.label}
              onPress={() => onPress(item.key)}
              className={`h-11 flex-1 items-center justify-center rounded-2xl ${TONE_CLASS[item.tone]}`}
            >
              {item.key === "back" ? (
                <Delete size={22} color="#24223F" />
              ) : (
                <Text className={`text-xl font-bold ${item.tone === "equals" ? "text-white" : "text-neutral-900"}`}>
                  {item.label}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

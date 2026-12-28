import { Text, TextInput, View } from "react-native";

function toDigitsOnly(text: string): string {
  return text.replace(/\D/g, "");
}

function formatGrouped(digits: string): string {
  if (digits === "") return "";
  return Number(digits).toLocaleString("id-ID");
}

interface CurrentBalanceFieldProps {
  title: string;
  value: string;
  onChangeText: (digits: string) => void;
}

// Kartu saldo di layar edit akun kas: angkanya bisa diubah untuk koreksi.
export function CurrentBalanceField({ title, value, onChangeText }: CurrentBalanceFieldProps) {
  return (
    <View className="rounded-[26px] bg-navy px-[18px] py-4">
      <Text className="text-xs" style={{ color: "#C9C7E4" }}>
        {title}
      </Text>
      <View className="flex-row items-center gap-1">
        <Text className="text-lg font-extrabold text-white">Rp</Text>
        <TextInput
          accessibilityLabel="Saldo terkini"
          keyboardType="numeric"
          value={formatGrouped(value)}
          onChangeText={(text) => onChangeText(toDigitsOnly(text))}
          selectTextOnFocus
          className="flex-1 py-1 text-[32px] font-extrabold text-white"
        />
      </View>
      <Text className="text-xs" style={{ color: "#C9C7E4" }}>
        Ubah angka ini untuk mengoreksi saldo lewat transaksi penyesuaian.
      </Text>
    </View>
  );
}

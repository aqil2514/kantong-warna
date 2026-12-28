import { TextInput, View } from "react-native";
import { Search } from "lucide-react-native";

// Kotak cari putih di layar daftar.
export function SearchBox({
  value,
  onChangeText,
  label,
}: {
  value: string;
  onChangeText: (value: string) => void;
  // Dipakai sebagai placeholder dan label aksesibilitas, mis. "Cari kategori".
  label: string;
}) {
  return (
    <View className="h-[46px] flex-row items-center gap-2 rounded-2xl bg-white px-3.5">
      <Search size={18} color="#77758F" />
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={`${label}…`}
        placeholderTextColor="#77758F"
        className="flex-1 py-0 text-sm text-neutral-900"
      />
    </View>
  );
}

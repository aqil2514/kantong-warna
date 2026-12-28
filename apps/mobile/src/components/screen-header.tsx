import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Plus } from "lucide-react-native";

interface ScreenHeaderProps {
  title: string;
  addLabel?: string;
  onAdd?: () => void;
}

// Header layar di luar tab: tombol kembali, judul tebal, dan (kalau ada `onAdd`) tombol tambah bulat.
export function ScreenHeader({ title, addLabel, onAdd }: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ paddingTop: insets.top + 8 }} className="flex-row items-center gap-2.5 bg-neutral-50 px-5 pb-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        onPress={() => router.back()}
        className="size-11 items-center justify-center rounded-2xl bg-white"
      >
        <ArrowLeft size={22} color="#24223F" />
      </Pressable>
      <Text className="flex-1 text-[22px] font-extrabold text-neutral-900">{title}</Text>
      {onAdd && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={onAdd}
          className="size-11 items-center justify-center rounded-full bg-red-600"
        >
          <Plus size={22} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

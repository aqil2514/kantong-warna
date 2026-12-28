import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { ChartNoAxesColumn, Ellipsis, House, Plus, ReceiptText, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Tinggi bagian tombol "+" yang menonjol di atas bilah putih. Harus ikut dihitung di dalam
// batas bilah: di Android, sentuhan di luar batas induk tidak diterima.
const OVERHANG = 16;

const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  index: { label: "Beranda", Icon: House },
  transactions: { label: "Transaksi", Icon: ReceiptText },
  reports: { label: "Laporan", Icon: ChartNoAxesColumn },
  more: { label: "Lainnya", Icon: Ellipsis },
};

// Navigasi bawah tema Kantong Warna: dua tab di kiri, dua di kanan, tombol "+" di tengah
// untuk mencatat transaksi.
export function BottomTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  function renderTab(route: BottomTabBarProps["state"]["routes"][number]) {
    const tab = TABS[route.name];
    if (!tab) return null;

    const focused = state.routes[state.index].key === route.key;
    const color = focused ? "#2E2B5F" : "#6E6C88";

    function handlePress() {
      const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    }

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: focused }}
        className="h-14 flex-1 items-center justify-center gap-1"
        onPress={handlePress}
        onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
      >
        <tab.Icon size={22} color={color} strokeWidth={2.2} />
        <Text numberOfLines={1} className="text-[11px] font-bold" style={{ color }}>
          {tab.label}
        </Text>
      </Pressable>
    );
  }

  return (
    <View pointerEvents="box-none" style={{ marginTop: -OVERHANG, paddingTop: OVERHANG }}>
      {/* Latar di balik sudut membulat bilah, sewarna halaman. */}
      <View pointerEvents="none" className="absolute inset-x-0 h-7 bg-neutral-50" style={{ top: OVERHANG }} />

      <View
        accessibilityRole="tablist"
        className="flex-row items-center rounded-t-[26px] bg-white px-1"
        style={{ height: 72 + insets.bottom, paddingBottom: insets.bottom }}
      >
        {state.routes.slice(0, 2).map(renderTab)}
        <View className="w-20" />
        {state.routes.slice(2).map(renderTab)}
      </View>

      <View pointerEvents="box-none" className="absolute inset-x-0 top-0 items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi"
          className="size-16 items-center justify-center rounded-full border-[6px] border-neutral-50 bg-red-600"
          onPress={() => router.push("/transactions/new")}
        >
          <Plus size={26} color="#FFFFFF" strokeWidth={2.8} />
        </Pressable>
      </View>
    </View>
  );
}

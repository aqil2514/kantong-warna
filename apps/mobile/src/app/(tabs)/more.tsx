import { useCallback } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Repeat,
  Settings,
  Shapes,
  Tag,
  Target,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { PageHeader } from "@/components/page-header";
import { useBalancesByAccountType } from "@/features/reports/account-type/use-balances-by-account-type";
import { useReportQuery } from "@/features/reports/shared/use-report-query";
import { useDatabase } from "@/lib/database";
import { formatRupiahShort } from "@/lib/utils";
import { useAppUpdate } from "@/shared/app-update";
import { useCloudSync } from "@/shared/cloud-sync";
import { getThirdPartySummary, type ThirdPartySummaryRow } from "@/shared/third-party-funds";

type MenuItem = {
  title: string;
  Icon: LucideIcon;
  color: string;
  href: Href;
  badge?: { text: string; tone: "ok" | "error" };
};

const DEBT_ITEMS: MenuItem[] = [
  { title: "Ringkasan kontak", Icon: UserRound, color: "#FF7A59", href: "/debts" as Href },
  { title: "Daftar utang piutang", Icon: ArrowLeftRight, color: "#FF7A59", href: "/debts/list" as Href },
];

const MASTER_ITEMS: MenuItem[] = [
  { title: "Akun", Icon: Wallet, color: "#7C5CFF", href: "/accounts" as Href },
  { title: "Kategori", Icon: Shapes, color: "#7C5CFF", href: "/categories" as Href },
  { title: "Periode kategori", Icon: CalendarDays, color: "#7C5CFF", href: "/categories/periods" as Href },
  { title: "Nama pihak", Icon: Users, color: "#7C5CFF", href: "/contacts" as Href },
  { title: "Label", Icon: Tag, color: "#7C5CFF", href: "/labels" as Href },
];

const NO_FUNDS: ThirdPartySummaryRow[] = [];

function MenuSection({ title, items }: { title?: string; items: MenuItem[] }) {
  const router = useRouter();

  return (
    <View className="gap-2">
      {title && <Text className="text-[15px] font-extrabold text-neutral-900">{title}</Text>}
      <View className="rounded-[22px] bg-white py-1">
        {items.map((item) => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            onPress={() => router.push(item.href)}
            className="h-12 flex-row items-center gap-3 px-3.5 active:bg-neutral-50"
          >
            <View className="size-8 items-center justify-center rounded-xl" style={{ backgroundColor: item.color }}>
              <item.Icon size={16} color="#FFFFFF" />
            </View>
            <Text className="flex-1 text-sm font-semibold text-neutral-900">{item.title}</Text>
            {item.badge && (
              <Text className={`text-xs font-bold ${item.badge.tone === "error" ? "text-red-700" : "text-emerald-700"}`}>
                {item.badge.text}
              </Text>
            )}
            <ChevronRight size={16} color="#5F5D79" />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// Tiga fitur dengan saldo sendiri, masing-masing dengan totalnya.
function FundTiles() {
  const router = useRouter();
  const db = useDatabase();
  const balances = useBalancesByAccountType();
  const fetcher = useCallback(() => getThirdPartySummary(db), [db]);
  const thirdParty = useReportQuery("third-party", fetcher, NO_FUNDS);

  const balanceOf = (type: "investment" | "forex") =>
    balances.data.find((row) => row.account_type === type)?.total ?? 0;

  const tiles = [
    { title: "Investasi", Icon: TrendingUp, color: "#22B88F", href: "/investments", value: balanceOf("investment") },
    {
      title: "Dana titipan",
      Icon: Users,
      color: "#3FA9F5",
      href: "/third-party",
      value: thirdParty.data.reduce((sum, row) => sum + row.remaining, 0),
    },
    { title: "Valas", Icon: CircleDollarSign, color: "#FFBE2E", href: "/forex", value: balanceOf("forex") },
  ];

  return (
    <View className="flex-row gap-2.5">
      {tiles.map((tile) => (
        <Pressable
          key={tile.title}
          accessibilityRole="button"
          onPress={() => router.push(tile.href as Href)}
          className="flex-1 gap-1.5 rounded-[22px] bg-white p-3"
        >
          <View className="size-9 items-center justify-center rounded-xl" style={{ backgroundColor: tile.color }}>
            <tile.Icon size={18} color="#FFFFFF" />
          </View>
          <View>
            <Text className="text-xs font-extrabold text-neutral-900" numberOfLines={1}>
              {tile.title}
            </Text>
            <Text className="text-[11px] text-neutral-600" numberOfLines={1}>
              {formatRupiahShort(tile.value)}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function useSettingsBadge(): MenuItem["badge"] {
  const { snapshot } = useCloudSync();
  const { state: updateState } = useAppUpdate();
  if (snapshot.status === "error") return { text: "Gagal sync", tone: "error" };
  if (updateState.status === "available") return { text: `Versi ${updateState.update.version} tersedia`, tone: "ok" };
  if (snapshot.status === "off") return undefined;
  if (snapshot.status === "syncing") return { text: "Menyinkronkan...", tone: "ok" };
  if (snapshot.pending > 0) return { text: `${snapshot.pending} menunggu`, tone: "ok" };
  return { text: "Tersinkron", tone: "ok" };
}

export default function MorePage() {
  const settingsBadge = useSettingsBadge();

  return (
    <View className="flex-1 bg-neutral-50">
      <PageHeader title="Lainnya" />
      <ScrollView className="flex-1" contentContainerClassName="gap-3 px-5 pb-8 pt-1">
        <FundTiles />
        <MenuSection
          items={[
            { title: "Anggaran", Icon: Target, color: "#E5533D", href: "/budgets" as Href },
            { title: "Berulang", Icon: Repeat, color: "#7C5CFF", href: "/recurring" as Href },
          ]}
        />
        <MenuSection title="Utang piutang" items={DEBT_ITEMS} />
        <MenuSection title="Data utama" items={MASTER_ITEMS} />
        <MenuSection
          items={[
            { title: "Pengaturan", Icon: Settings, color: "#2E2B5F", href: "/settings" as Href, badge: settingsBadge },
          ]}
        />
      </ScrollView>
    </View>
  );
}

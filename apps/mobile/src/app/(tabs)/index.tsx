import { Text, View } from "react-native";
import { PageHeader } from "@/components/page-header";
import { DashboardContent } from "@/features/dashboard";

export default function HomePage() {
  const today = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" });

  return (
    <View className="flex-1 bg-neutral-50">
      <PageHeader
        title={
          <View>
            <Text className="text-[13px] text-neutral-600">{today}</Text>
            <Text className="text-[22px] font-extrabold text-neutral-900">Beranda</Text>
          </View>
        }
      />
      <DashboardContent />
    </View>
  );
}

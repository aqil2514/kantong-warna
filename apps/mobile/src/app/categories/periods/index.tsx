import { View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { PeriodList } from "@/features/categories/period/content/period-list";
import { useCategoryPeriods } from "@/features/categories/period/content/use-category-periods";

export default function CategoryPeriodsPage() {
  const router = useRouter();
  const { periods, isLoading } = useCategoryPeriods();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader
          title="Periode kategori"
          addLabel="Tambah periode"
          onAdd={() => router.push("/categories/periods/new")}
        />
        <PeriodList periods={periods} isLoading={isLoading} />
      </View>
    </>
  );
}

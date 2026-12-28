import { useMemo, useState } from "react";
import { View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { SearchBox } from "@/components/search-box";
import { LabelList } from "@/features/labels/content/label-list";
import { useLabels } from "@/features/labels/content/use-labels";

export default function LabelsPage() {
  const router = useRouter();
  const { labels, isLoading } = useLabels();
  const [search, setSearch] = useState("");

  const filteredLabels = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return labels;
    return labels.filter((label) => label.name.toLowerCase().includes(keyword));
  }, [labels, search]);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Label" addLabel="Tambah label" onAdd={() => router.push("/labels/new")} />

        <LabelList
          labels={filteredLabels}
          header={<SearchBox label="Cari label" value={search} onChangeText={setSearch} />}
          isLoading={isLoading}
          hasAnyLabel={labels.length > 0}
          onPress={(id) => router.push({ pathname: "/labels/[id]/edit", params: { id } })}
        />
      </View>
    </>
  );
}

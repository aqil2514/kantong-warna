import { Tabs } from "expo-router/js-tabs";
import { BottomTabBar } from "@/components/bottom-tab-bar";

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <BottomTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "#F2F1F8" } }}
    >
      {/* Urutan di sini menentukan urutan tab di bilah bawah. */}
      <Tabs.Screen name="index" />
      <Tabs.Screen name="transactions" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}

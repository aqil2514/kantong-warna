import { Text, View } from "react-native";

const AVATAR_COLORS = ["#FFD9CC", "#D9D0FF", "#CCEFE4", "#FFE9B8", "#CFE8FF", "#FFD3E5"];

// Bulatan berinisial untuk orang; warnanya tetap untuk satu id.
export function InitialAvatar({ id, name }: { id: string; name: string }) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;

  return (
    <View
      className="size-10 items-center justify-center rounded-full"
      style={{ backgroundColor: AVATAR_COLORS[hash % AVATAR_COLORS.length] }}
    >
      <Text className="text-[15px] font-extrabold text-neutral-900">
        {(Array.from(name.trim())[0] ?? "?").toUpperCase()}
      </Text>
    </View>
  );
}

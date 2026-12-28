import { Pressable, View } from "react-native";

interface ToggleSwitchProps {
  value: boolean;
  onToggle: () => void;
  accessibilityLabel: string;
}

// Sakelar kecil ala desain (36×22); area sentuhnya diperlebar lewat padding dan hitSlop.
export function ToggleSwitch({ value, onToggle, accessibilityLabel }: ToggleSwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onPress={onToggle}
      hitSlop={6}
      className="py-2.5"
    >
      <View
        className={`h-[22px] w-9 flex-row rounded-full p-[3px] ${value ? "justify-end bg-emerald-500" : "justify-start bg-neutral-300"}`}
      >
        <View className="size-4 rounded-full bg-white" />
      </View>
    </Pressable>
  );
}

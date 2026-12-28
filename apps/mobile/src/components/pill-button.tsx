import { Pressable, Text } from "react-native";

const VARIANTS = {
  primary: { box: "bg-navy", text: "text-white" },
  outline: { box: "border-2 border-neutral-200 bg-white", text: "text-neutral-900" },
  danger: { box: "border-2 border-red-200 bg-white", text: "text-red-700" },
  light: { box: "bg-white", text: "text-navy" },
};

interface PillButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: keyof typeof VARIANTS;
}

export function PillButton({ label, onPress, disabled, variant = "outline" }: PillButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      className={`h-[46px] items-center justify-center rounded-full px-4 active:opacity-80 disabled:opacity-50 ${VARIANTS[variant].box}`}
    >
      <Text className={`text-sm font-bold ${VARIANTS[variant].text}`}>{label}</Text>
    </Pressable>
  );
}

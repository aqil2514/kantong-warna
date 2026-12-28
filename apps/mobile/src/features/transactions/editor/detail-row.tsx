import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";

interface DetailRowProps {
  Icon: LucideIcon;
  color?: string;
  label: string;
  value?: string | null;
  placeholder?: string;
  onPress?: () => void;
  disabled?: boolean;
  // Mengganti teks nilai, mis. kotak isian catatan.
  children?: ReactNode;
}

// Satu baris isian layar edit: ikon berwarna, nama isian, dan nilainya.
export function DetailRow({
  Icon,
  color = "#7C5CFF",
  label,
  value,
  placeholder,
  onPress,
  disabled,
  children,
}: DetailRowProps) {
  const className = `min-h-[60px] flex-row items-center gap-3 rounded-[20px] bg-white py-2 pl-2.5 pr-3.5 ${disabled ? "opacity-50" : ""}`;
  const content = (
    <>
      <View className="size-[38px] items-center justify-center rounded-[13px]" style={{ backgroundColor: color }}>
        <Icon size={18} color="#FFFFFF" />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] text-neutral-600">{label}</Text>
        {children ?? (
          <Text className={`text-sm font-bold ${value ? "text-neutral-900" : "text-neutral-400"}`} numberOfLines={1}>
            {value || placeholder}
          </Text>
        )}
      </View>
      {onPress && <ChevronRight size={16} color="#5F5D79" />}
    </>
  );

  // Baris berisi kotak ketik bukan Pressable: induk yang "disabled" membuat isinya ikut dianggap nonaktif.
  if (!onPress) return <View className={className}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      className={className}
    >
      {content}
    </Pressable>
  );
}

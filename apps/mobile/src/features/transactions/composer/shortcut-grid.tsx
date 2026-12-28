import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Plus } from "lucide-react-native";

export interface Shortcut {
  id: string;
  label: string;
  color: string;
  icon: ReactNode;
}

interface ShortcutGridProps {
  items: Shortcut[];
  selectedId: string | null;
  onSelect: (item: Shortcut) => void;
  moreLabel: string;
  onMore: () => void;
  disabled?: boolean;
}

// Kisi 4 kolom ubin berwarna; ubin terakhir membuka daftar lengkap.
export function ShortcutGrid({ items, selectedId, onSelect, moreLabel, onMore, disabled }: ShortcutGridProps) {
  return (
    <View className={`flex-row flex-wrap gap-y-2 ${disabled ? "opacity-50" : ""}`}>
      {items.map((item) => (
        <Tile
          key={item.id}
          label={item.label}
          color={item.color}
          selected={item.id === selectedId}
          disabled={disabled}
          onPress={() => onSelect(item)}
        >
          {item.icon}
        </Tile>
      ))}
      <Tile label={moreLabel} color="#E9E7F3" selected={false} disabled={disabled} onPress={onMore}>
        <Plus size={20} color="#24223F" />
      </Tile>
    </View>
  );
}

function Tile({
  label,
  color,
  selected,
  disabled,
  onPress,
  children,
}: {
  label: string;
  color: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      disabled={disabled}
      onPress={onPress}
      className="w-1/4 items-center gap-1 px-1"
    >
      <View className={`rounded-[18px] border-2 p-0.5 ${selected ? "border-grape" : "border-transparent"}`}>
        <View className="size-11 items-center justify-center rounded-2xl" style={{ backgroundColor: color }}>
          {children}
        </View>
      </View>
      <Text className="text-[11px] font-semibold text-neutral-900" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

import { View } from "react-native";
import { PillButton } from "@/components/pill-button";

type InvestmentActionsProps = {
  onPressPurchase: () => void;
  onPressSell: () => void;
  onPressWriteOff: () => void;
};

export function InvestmentActions({ onPressPurchase, onPressSell, onPressWriteOff }: InvestmentActionsProps) {
  return (
    <View className="flex-row gap-2">
      <View className="flex-1">
        <PillButton label="Beli" variant="primary" onPress={onPressPurchase} />
      </View>
      <View className="flex-1">
        <PillButton label="Jual" onPress={onPressSell} />
      </View>
      <View className="flex-1">
        <PillButton label="Write-off" variant="danger" onPress={onPressWriteOff} />
      </View>
    </View>
  );
}

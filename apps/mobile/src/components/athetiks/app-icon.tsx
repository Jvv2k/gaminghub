import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

export function AppIcon({
  name,
  size = 16,
  color,
}: {
  name: SymbolName;
  size?: number;
  color: string;
}) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

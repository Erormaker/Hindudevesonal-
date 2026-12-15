import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

interface LinearGradientProps {
  colors: string[];
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  children?: React.ReactNode;
}

export const LinearGradient: React.FC<LinearGradientProps> = ({
  colors,
  style,
  pointerEvents,
  children,
}) => {
  const gradientBg =
    colors.length >= 2
      ? { backgroundImage: `linear-gradient(180deg, ${colors.join(', ')})` }
      : { backgroundColor: colors[0] || 'transparent' };

  return (
    <View
      pointerEvents={pointerEvents}
      style={[gradientBg as unknown as ViewStyle, style]}
    >
      {children}
    </View>
  );
};

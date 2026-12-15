import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

export const SafeAreaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>{children}</>
);

export const SafeAreaView: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: string[];
}> = ({ children, style }) => <View style={style}>{children}</View>;

export function useSafeAreaInsets() {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

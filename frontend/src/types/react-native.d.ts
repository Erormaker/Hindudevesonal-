declare module 'react-native' {
  export type StyleProp<T> = T | T[] | null | undefined | false;
  export type ViewStyle = Record<string, any>;
  export type TextStyle = Record<string, any>;
  export type FlatList<T = any> = {
    scrollToIndex: (params: { index: number; animated?: boolean }) => void;
    _type?: T;
  };
  const RN: Record<string, any>;
  export const ActivityIndicator: any;
  export const FlatList: any;
  export const Image: any;
  export const Linking: any;
  export const Modal: any;
  export const NativeModules: any;
  export const PanResponder: any;
  export const Platform: { OS: 'web' | 'android' | 'ios'; [key: string]: any };
  export const Pressable: any;
  export const RefreshControl: any;
  export const SafeAreaView: any;
  export const ScrollView: any;
  export const StatusBar: any;
  export const StyleSheet: any;
  export const Switch: any;
  export const Text: any;
  export const TextInput: any;
  export const View: any;
  export const useWindowDimensions: () => { width: number; height: number };
  export default RN;
}

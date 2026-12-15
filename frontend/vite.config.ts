import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react-native': 'react-native-web',
      '@expo/vector-icons': path.resolve(__dirname, 'src/shims/Ionicons.tsx'),
      'expo-linear-gradient': path.resolve(__dirname, 'src/shims/LinearGradient.tsx'),
      'react-native-safe-area-context': path.resolve(__dirname, 'src/shims/SafeArea.tsx'),
    },
  },
  define: {
    __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
    global: 'window',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});

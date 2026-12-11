import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../lib/auth';
import { DrillsProvider } from '../lib/drills';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DrillsProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#080F1A' },
            }}
          />
        </DrillsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

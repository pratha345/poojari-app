import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { C } from '@/components/ui';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: C.accent, background: C.bg, card: C.bg, text: C.text, border: C.border },
};

// Root stack: the tab bar lives in the (tabs) group; detail screens are pushed on top of it.
export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <AnimatedSplashOverlay />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.primary,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: C.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="blog/[slug]" options={{ title: 'लेख' }} />
        <Stack.Screen name="aarti/[slug]" options={{ title: 'आरती' }} />
        <Stack.Screen name="puja/[slug]" options={{ title: 'पूजा' }} />
      </Stack>
    </ThemeProvider>
  );
}

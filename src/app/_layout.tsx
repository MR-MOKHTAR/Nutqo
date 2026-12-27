import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { startModels } from '@/models/models';
import { startRecognition } from '@/speech/recognition';
import { FONT, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
startRecognition();
void startModels().finally(() => SplashScreen.hide());

export default function RootLayout() {
  const theme = useTheme();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.background);
  }, [theme.background]);
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.background },
          headerStyle: { backgroundColor: theme.background },
          headerShadowVisible: false,
          headerTintColor: theme.text,
          headerTitleStyle: { fontFamily: FONT, fontWeight: '700', fontSize: 20 },
        }}>
        <Stack.Screen name="index" options={{ title: 'Nutqo' }} />
        <Stack.Screen name="languages" options={{ title: 'زبان‌ها' }} />
      </Stack>
    </>
  );
}

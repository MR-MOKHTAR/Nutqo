import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { strings } from '@/i18n';
import { startModels } from '@/models/models';
import { startRecognition } from '@/speech/recognition';
import { FONT, useColors } from '@/theme';
import { startUpdates } from '@/updates/updates';

void SplashScreen.preventAutoHideAsync();
startRecognition();
void startModels().finally(() => SplashScreen.hide());
void startUpdates();

export default function RootLayout() {
  const colors = useColors();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.paper);
  }, [colors.paper]);
  return (
    <>
      <StatusBar style="auto" />
      {/* white buttons, on the ground that Foot and the console give them */}
      <NavigationBar style="light" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.paper },
          headerStyle: { backgroundColor: colors.paper },
          headerShadowVisible: false,
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: FONT, fontWeight: '800', fontSize: 20 },
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: strings.settings.title }} />
        <Stack.Screen name="models" options={{ title: strings.models.title }} />
      </Stack>
    </>
  );
}

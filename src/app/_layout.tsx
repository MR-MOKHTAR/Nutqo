import { NavigationBar } from 'expo-navigation-bar';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { strings } from '@/i18n';
import { startModels } from '@/models/models';
import { startRecognition } from '@/speech/recognition';
import { FONT, useColors } from '@/theme';

void SplashScreen.preventAutoHideAsync();
startRecognition();
void startModels().finally(() => SplashScreen.hide());

export default function RootLayout() {
  const colors = useColors();
  const path = usePathname();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.paper);
  }, [colors.paper]);
  return (
    <>
      <StatusBar style="auto" />
      {/* set here and not in the screens: a screen below another one can take effect again after it */}
      <NavigationBar style={path === '/' ? 'light' : 'auto'} />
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

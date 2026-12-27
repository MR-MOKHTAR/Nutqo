import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { LANGUAGES } from '@/i18n/languages';
import { setAppLanguage, type AppLanguage } from '@/settings';
import { consoleColor, spacing, useColors } from '@/theme';

/** The first start: every language greets in its own words and direction, and a press picks it. */
export function Welcome() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<AppLanguage | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: consoleColor }}>
      <StatusBar style="light" />
      <NavigationBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.xxl, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', gap: spacing.sm }}>
          <Image accessibilityIgnoresInvertColors source={require('../../../assets/splash.png')} style={{ width: 96, height: 96 }} />
          <Text kind="title" color="consoleInk">
            Nutqo
          </Text>
        </View>
        <View>
          {LANGUAGES.map(({ code, name, hello }) => (
            <Pressable
              key={code}
              accessibilityRole="button"
              accessibilityLabel={name}
              disabled={picked !== null}
              onPress={() => {
                setPicked(code);
                void setAppLanguage(code);
              }}
              android_ripple={{ color: colors.consoleRaised }}
              style={{
                direction: code === 'en' ? 'ltr' : 'rtl',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: spacing.xxl,
                paddingVertical: spacing.md,
                borderTopWidth: 1,
                borderColor: colors.consoleRaised,
                backgroundColor: picked === code ? colors.consoleRaised : 'transparent',
              }}>
              <Text kind="display" color="consoleInk">
                {hello}
              </Text>
              <Text kind="heading" color="consoleMuted">
                {name}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

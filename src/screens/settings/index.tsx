import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { Updates } from './updates';

import { Card } from '@/components/card';
import { Foot } from '@/components/foot';
import { Icon, type IconName } from '@/components/icon';
import { Text } from '@/components/text';
import { language, strings } from '@/i18n';
import { LANGUAGES } from '@/i18n/languages';
import { MODELS, sizeText } from '@/models/catalog';
import { models, runningDownloads } from '@/models/models';
import { setAppLanguage } from '@/settings';
import { recognition } from '@/speech/recognition';
import { MAX_WIDTH, radius, spacing, TOUCH, useColors } from '@/theme';
import { REPOSITORY } from '@/updates/release';
import { VERSION } from '@/updates/updates';
import { digits } from '@/utils/format';
import { useStore } from '@/utils/store';

const t = strings.settings;

export function Settings() {
  const router = useRouter();
  const { models: all } = useStore(models);
  const installed = MODELS.filter((m) => all[m.id].status === 'installed');
  const size = sizeText(installed.reduce((sum, m) => sum + m.size, 0));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl, gap: spacing.xl, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
        <Section title={t.language}>
          <LanguageSwitch />
        </Section>
        <Section title={t.models}>
          <Card>
            <Row
              title={strings.models.manage}
              detail={installed.length > 0 ? strings.models.summary(digits(installed.length, language), size) : strings.models.none}
              icon="forward"
              onPress={() => router.push('/models')}
            />
          </Card>
        </Section>
        <Section title={strings.updates.title}>
          <Updates />
        </Section>
        <Section title={t.about}>
          <Card>
            <Row title={t.version} detail={digits(VERSION, language)} />
            <Row title={t.source} icon="external" onPress={() => void Linking.openURL(`https://github.com/${REPOSITORY}`)} />
            <Row title={t.engine} icon="external" onPress={() => void Linking.openURL('https://huggingface.co/TelegramMessenger/TinyASR')} />
          </Card>
          <Text kind="small" color="muted" style={{ paddingHorizontal: spacing.sm }}>
            {t.license}
          </Text>
        </Section>
      </ScrollView>
      <Foot />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text kind="heading" accessibilityRole="header" style={{ paddingHorizontal: spacing.sm }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ title, detail, icon, onPress }: { title: string; detail?: string; icon?: IconName; onPress?: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text>{title}</Text>
        {detail && (
          <Text kind="small" color="muted">
            {detail}
          </Text>
        )}
      </View>
      {icon && <Icon name={icon} size={22} color="muted" />}
    </Pressable>
  );
}

function LanguageSwitch() {
  const colors = useColors();
  const busy = useStore(recognition).mode !== 'idle';
  return (
    <View style={{ gap: spacing.sm }}>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', padding: spacing.xs, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, opacity: busy ? 0.5 : 1 }}>
        {LANGUAGES.map(({ code, name }) => {
          const on = code === language;
          return (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: busy }}
              disabled={busy || on}
              onPress={() => void setAppLanguage(code, runningDownloads())}
              style={{ flex: 1, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - spacing.xs, backgroundColor: on ? colors.accent : 'transparent' }}>
              <Text kind="heading" color={on ? 'onAccent' : 'ink'}>
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {busy && (
        <Text kind="small" color="muted" style={{ paddingHorizontal: spacing.sm }}>
          {t.busy}
        </Text>
      )}
    </View>
  );
}

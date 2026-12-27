import { useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { Model } from 'tinyasr';

import { Button, IconButton } from '@/components/button';
import { Card } from '@/components/card';
import { Foot } from '@/components/foot';
import { Icon } from '@/components/icon';
import { ModelRow } from '@/components/model-row';
import { Text } from '@/components/text';
import { strings } from '@/i18n';
import { hasDialects, MODELS, optionName, SUGGESTED } from '@/models/catalog';
import { langOf, models, selectLang, selectModel } from '@/models/models';
import { MAX_WIDTH, radius, spacing, TOUCH, useColors } from '@/theme';
import { useStore } from '@/utils/store';

const t = strings.models;

/** The sheet comes up from below. Not an `entering` animation: those miss a change of height on the way. */
const RISE = {
  animationName: { from: { transform: [{ translateY: 480 }] }, to: { transform: [{ translateY: 0 }] } },
  animationDuration: 260,
  animationTimingFunction: 'ease-out',
} as const;

/** Where the model for the next recording is chosen, over the studio. */
export function ModelSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Sheet onClose={onClose} />
    </Modal>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const router = useRouter();
  const still = useReducedMotion();
  const { selected, models: all, langs } = useStore(models);
  const installed = MODELS.filter((m) => all[m.id].status === 'installed');
  const suggested = SUGGESTED.filter((m) => all[m.id].status !== 'installed');

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: colors.scrim }} />
      <Animated.View
        accessibilityViewIsModal
        style={{ width: '100%', maxWidth: MAX_WIDTH, maxHeight: '85%', alignSelf: 'center', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.paper, ...(still ? null : RISE) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: spacing.xl, paddingEnd: spacing.md, paddingTop: spacing.md }}>
          <Text kind="title" accessibilityRole="header" style={{ flex: 1 }}>
            {strings.studio.chooseModel}
          </Text>
          <IconButton icon="close" color="muted" label={strings.close} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.lg }}>
          {installed.length > 0 && (
            <Card>
              {installed.map((m) => (
                <View key={m.id}>
                  <ModelRow model={m} selected={m.id === selected} onPress={() => selectModel(m.id)} installedEnd={<Radio on={m.id === selected} />} />
                  {m.id === selected && m.langs.length > 1 && <Languages model={m} lang={langOf(m, langs)} />}
                </View>
              ))}
            </Card>
          )}
          {suggested.length > 0 && (
            <View style={{ gap: spacing.sm }}>
              <Text kind="small" color="muted" style={{ paddingHorizontal: spacing.sm }}>
                {t.suggested}
              </Text>
              <Card>
                {suggested.map((m) => (
                  <ModelRow key={m.id} model={m} />
                ))}
              </Card>
            </View>
          )}
          <Button
            label={t.manage}
            onPress={() => {
              onClose();
              router.push('/models');
            }}
          />
        </ScrollView>
        <Foot />
      </Animated.View>
    </View>
  );
}

function Radio({ on }: { on: boolean }) {
  const colors = useColors();
  return (
    <View style={{ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: on ? 0 : 2, borderColor: colors.muted, backgroundColor: on ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on && <Icon name="check" size={18} color="onAccent" />}
      </View>
    </View>
  );
}

/** Which of its languages or dialects a model listens for. */
function Languages({ model, lang }: { model: Model; lang: string }) {
  const colors = useColors();
  const label = hasDialects(model) ? t.dialect : t.language;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm }}>
      <Text kind="small" color="muted">
        {label}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {model.langs.map((l) => (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ checked: l === lang }}
            hitSlop={4}
            onPress={() => selectLang(model.id, l)}
            style={{
              minHeight: 40,
              justifyContent: 'center',
              paddingHorizontal: spacing.lg,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: l === lang ? colors.accent : colors.line,
              backgroundColor: l === lang ? colors.accent : 'transparent',
            }}>
            <Text kind="small" color={l === lang ? 'onAccent' : 'ink'}>
              {optionName(model, l)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

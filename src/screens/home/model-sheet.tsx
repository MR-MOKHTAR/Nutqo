import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Model } from 'tinyasr';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ModelRow } from '@/components/model-row';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { strings } from '@/i18n';
import { hasDialects, MODELS, optionName, SUGGESTED } from '@/models/catalog';
import { langOf, models, selectLang, selectModel } from '@/models/models';
import { spacing, TOUCH, useColors } from '@/theme';
import { useStore } from '@/utils/store';

const t = strings.models;

/** Where the model for the next recording is chosen, over the studio. */
export function ModelSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} title={strings.studio.chooseModel} onClose={onClose}>
      <Choices onClose={onClose} />
    </Sheet>
  );
}

function Choices({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { selected, models: all, langs } = useStore(models);
  const installed = MODELS.filter((m) => all[m.id].status === 'installed');
  const suggested = SUGGESTED.filter((m) => all[m.id].status !== 'installed');

  return (
    <>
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
    </>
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

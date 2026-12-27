import { NavigationBar } from 'expo-navigation-bar';
import { useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Model } from 'tinyasr';

import { Icon } from '@/components/icon';
import { ModelRow } from '@/components/model-row';
import { Text } from '@/components/text';
import { strings } from '@/i18n';
import { MODELS, searchModels, SUGGESTED } from '@/models/catalog';
import { models } from '@/models/models';
import { FONT, MAX_WIDTH, radius, spacing, TOUCH, type, useColors } from '@/theme';
import { useStore } from '@/utils/store';

const t = strings.models;

/** Those the user most likely wants stand first. */
const ORDER = new Map([...new Set([...SUGGESTED, ...MODELS])].map((m, i) => [m.id, i]));

type Item = { title: string } | { model: Model; first: boolean; last: boolean };

function group(title: string, list: Model[]): Item[] {
  return list.length === 0 ? [] : [{ title }, ...list.map((model, i) => ({ model, first: i === 0, last: i === list.length - 1 }))];
}

/** Every model there is: what is on the phone, and what can come. */
export function Models() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { models: all } = useStore(models);
  const [words, setWords] = useState('');

  const found = [...searchModels(words)].sort((a, b) => ORDER.get(a.id)! - ORDER.get(b.id)!);
  // a download that has begun belongs to the phone already
  const here = (m: Model) => all[m.id].status !== 'absent' || all[m.id].bytes > 0;
  const items = [...group(t.onPhone, found.filter(here)), ...group(t.available, found.filter((m) => !here(m)))];

  return (
    <>
      <NavigationBar style="auto" />
      <FlatList
        style={{ marginBottom: insets.bottom }}
        data={items}
        keyExtractor={(item) => ('title' in item ? item.title : item.model.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md, paddingTop: spacing.sm }}>
            <Text kind="small" color="muted">
              {t.note}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: TOUCH / 2, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }}>
              <Icon name="search" size={22} color="muted" />
              <TextInput
                value={words}
                onChangeText={setWords}
                placeholder={t.search}
                accessibilityLabel={t.search}
                placeholderTextColor={colors.muted}
                selectionColor={colors.accent}
                autoCorrect={false}
                returnKeyType="search"
                style={{ flex: 1, minHeight: TOUCH, padding: 0, fontFamily: FONT, fontSize: type.body.fontSize, color: colors.ink }}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          <Text color="muted" style={{ textAlign: 'center', paddingVertical: spacing.xxl }}>
            {t.noMatch}
          </Text>
        }
        renderItem={({ item }) =>
          'title' in item ? (
            <Text kind="heading" accessibilityRole="header" style={{ paddingTop: spacing.xl, paddingBottom: spacing.sm, paddingHorizontal: spacing.sm }}>
              {item.title}
            </Text>
          ) : (
            <View
              style={{
                overflow: 'hidden',
                backgroundColor: colors.card,
                borderColor: colors.line,
                borderStartWidth: 1,
                borderEndWidth: 1,
                borderTopWidth: 1,
                borderBottomWidth: item.last ? 1 : 0,
                borderTopLeftRadius: item.first ? radius.md : 0,
                borderTopRightRadius: item.first ? radius.md : 0,
                borderBottomLeftRadius: item.last ? radius.md : 0,
                borderBottomRightRadius: item.last ? radius.md : 0,
              }}>
              <ModelRow model={item.model} />
            </View>
          )
        }
      />
    </>
  );
}

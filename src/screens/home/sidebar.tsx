import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/button';
import { Card } from '@/components/card';
import { Foot } from '@/components/foot';
import { Icon, type IconName } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { conversations, conversationText, openConversation, removeConversation, renameConversation, shownTitle } from '@/conversations/conversations';
import type { Conversation } from '@/conversations/storage';
import { strings } from '@/i18n';
import { recognition, stopRecognition } from '@/speech/recognition';
import { FONT, radius, spacing, TOUCH, type, useColors } from '@/theme';
import { dayOf } from '@/utils/format';
import { useStore } from '@/utils/store';

const t = strings.chats;

/** The saved conversations, and the way to the settings. */
export function Sidebar({ now, onClose }: { now: number; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { list, open } = useStore(conversations);
  const [chosen, setChosen] = useState<Conversation | null>(null);

  const go = (id: number | null) => {
    openConversation(id);
    onClose();
  };
  const items = list.map((c, i) => {
    const day = dayOf(c.updated, now);
    return { c, day: i === 0 || dayOf(list[i - 1].updated, now) !== day ? day : null };
  });

  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.paper }}>
      <View style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.sm }}>
        <Line icon="new" title={t.new} strong onPress={() => go(null)} />
      </View>
      <FlatList
        data={items}
        keyExtractor={({ c }) => String(c.id)}
        contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.lg }}
        ListEmptyComponent={
          <Text kind="small" color="muted" style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
            {t.empty}
          </Text>
        }
        renderItem={({ item: { c, day } }) => (
          <View>
            {day && (
              <Text kind="small" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xs }}>
                {t[day]}
              </Text>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: c.id === open ? colors.accentSoft : 'transparent' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: c.id === open }}
                android_ripple={{ color: colors.line }}
                onPress={() => go(c.id)}
                onLongPress={() => setChosen(c)}
                style={{ flex: 1, minHeight: TOUCH, justifyContent: 'center', paddingStart: spacing.md }}>
                <Text numberOfLines={1}>{shownTitle(c)}</Text>
              </Pressable>
              <IconButton icon="more" color="muted" size={40} label={t.options(shownTitle(c))} onPress={() => setChosen(c)} />
            </View>
          </View>
        )}
      />
      <View style={{ padding: spacing.sm, borderTopWidth: 1, borderColor: colors.line }}>
        <Line
          icon="settings"
          title={strings.settings.title}
          onPress={() => {
            onClose();
            router.push('/settings');
          }}
        />
      </View>
      <Foot />
      <Sheet visible={chosen !== null} title={chosen ? shownTitle(chosen) : ''} onClose={() => setChosen(null)}>
        {chosen && <Options conversation={chosen} onClose={() => setChosen(null)} />}
      </Sheet>
    </View>
  );
}

function Line({ icon, title, strong, danger, onPress }: { icon: IconName; title: string; strong?: boolean; danger?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: colors.line }}
      onPress={onPress}
      style={{ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.sm, overflow: 'hidden' }}>
      <Icon name={icon} size={22} color={danger ? 'onWarning' : strong ? 'accent' : 'ink'} />
      <Text kind={strong ? 'heading' : 'body'} color={danger ? 'onWarning' : strong ? 'accent' : 'ink'} style={{ flex: 1 }}>
        {title}
      </Text>
    </Pressable>
  );
}

/** What can be done with a saved conversation. */
function Options({ conversation: c, onClose }: { conversation: Conversation; onClose: () => void }) {
  const [naming, setNaming] = useState(false);
  if (naming) return <Rename conversation={c} onClose={onClose} />;
  const remove = () =>
    Alert.alert(t.removeTitle(shownTitle(c)), t.removeBody, [
      { text: strings.models.cancel, style: 'cancel' },
      {
        text: strings.models.delete,
        style: 'destructive',
        onPress: () => {
          if (recognition.get().part?.conversation === c.id) stopRecognition();
          removeConversation(c.id);
          onClose();
        },
      },
    ]);
  return (
    <Card>
      <Line icon="share" title={t.share} onPress={() => void Share.share({ message: conversationText(c.id) })} />
      <Line icon="rename" title={t.rename} onPress={() => setNaming(true)} />
      <Line icon="delete" title={strings.models.delete} danger onPress={remove} />
    </Card>
  );
}

function Rename({ conversation: c, onClose }: { conversation: Conversation; onClose: () => void }) {
  const colors = useColors();
  const [title, setTitle] = useState(c.title);
  const save = () => {
    renameConversation(c.id, title);
    onClose();
  };
  return (
    <>
      <TextInput
        value={title}
        onChangeText={setTitle}
        autoFocus
        selectTextOnFocus
        maxLength={80}
        accessibilityLabel={t.name}
        placeholder={t.name}
        placeholderTextColor={colors.muted}
        // the title is marked when the field opens, so its letters must stay readable
        selectionColor={colors.accentSoft}
        cursorColor={colors.accent}
        returnKeyType="done"
        onSubmitEditing={save}
        style={{ minHeight: TOUCH, paddingHorizontal: spacing.lg, paddingVertical: 0, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, fontFamily: FONT, fontSize: type.body.fontSize, color: colors.ink }}
      />
      <Button kind="filled" label={t.save} onPress={save} />
    </>
  );
}

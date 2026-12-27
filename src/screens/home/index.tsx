import { useEffect, useState } from 'react';
import { BackHandler, Linking, useWindowDimensions, View } from 'react-native';
import { Drawer } from 'react-native-drawer-layout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Composer } from './composer';
import { Empty } from './empty';
import { ModelSheet } from './model-sheet';
import { Sidebar } from './sidebar';
import { Transcript } from './transcript';

import { Banner } from '@/components/banner';
import { IconButton } from '@/components/button';
import { Text } from '@/components/text';
import { conversations, openConversation, shownTitle } from '@/conversations/conversations';
import { language, strings } from '@/i18n';
import { models } from '@/models/models';
import { dismissError, recognition } from '@/speech/recognition';
import { MAX_WIDTH, spacing, useColors } from '@/theme';
import { useStore } from '@/utils/store';

export function Home() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { selected } = useStore(models);
  const { list, open, parts } = useStore(conversations);
  const [choosing, setChoosing] = useState(false);
  /** When the menu was opened; its days are counted from there. */
  const [menu, setMenu] = useState<{ open: boolean; now: number }>({ open: false, now: 0 });
  const conversation = list.find((c) => c.id === open);

  // the phone's back button closes the menu and not the app
  useEffect(() => {
    if (!menu.open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenu((m) => ({ ...m, open: false }));
      return true;
    });
    return () => back.remove();
  }, [menu.open]);

  return (
    <Drawer
      open={menu.open}
      onOpen={() => setMenu({ open: true, now: Date.now() })}
      onClose={() => setMenu((m) => ({ ...m, open: false }))}
      direction={language === 'en' ? 'ltr' : 'rtl'}
      drawerType="front"
      drawerStyle={{ width: Math.min(320, width * 0.84), backgroundColor: colors.paper }}
      overlayStyle={{ backgroundColor: colors.scrim }}
      overlayAccessibilityLabel={strings.close}
      renderDrawerContent={() => <Sidebar now={menu.now} onClose={() => setMenu((m) => ({ ...m, open: false }))} />}>
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.paper }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
          <IconButton icon="menu" label={strings.chats.menu} onPress={() => setMenu({ open: true, now: Date.now() })} />
          <Text kind="heading" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
            {conversation ? shownTitle(conversation) : 'Nutqo'}
          </Text>
          <IconButton icon="new" label={strings.chats.new} disabled={open === null} onPress={() => openConversation(null)} />
        </View>
        {parts.length === 0 ? <Empty ready={selected !== null} /> : <Transcript />}
        <Problem />
        <Composer onModel={() => setChoosing(true)} />
        <ModelSheet visible={choosing} onClose={() => setChoosing(false)} />
      </View>
    </Drawer>
  );
}

/** Why the last recording or file did not work. */
function Problem() {
  const { error } = useStore(recognition);
  if (!error) return null;
  const asked = error === 'permission' || error === 'permission-blocked';
  const action = error === 'permission-blocked' ? { label: strings.permission.open, onPress: () => void Linking.openSettings() } : undefined;
  return (
    <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
      <Banner message={asked ? strings.permission.body : strings.errors[error]} action={action} onClose={dismissError} />
    </View>
  );
}

import { NavigationBar } from 'expo-navigation-bar';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Console } from './console';
import { Empty } from './empty';
import { Header } from './header';
import { ModelSheet } from './model-sheet';
import { TextBar } from './text-bar';
import { Transcript } from './transcript';

import { Banner } from '@/components/banner';
import { strings } from '@/i18n';
import { models } from '@/models/models';
import { dismissError, fullText, recognition, restoreText } from '@/speech/recognition';
import { MAX_WIDTH, spacing } from '@/theme';
import { useStore } from '@/utils/store';

export function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { selected } = useStore(models);
  const s = useStore(recognition);
  const [choosing, setChoosing] = useState(false);
  const [cleared, setCleared] = useState<string | null>(null);
  const idle = s.mode === 'idle';
  const empty = idle && fullText(s) === '';

  let banner = null;
  if (s.error === 'permission' || s.error === 'permission-blocked') {
    const action = s.error === 'permission-blocked' ? { label: strings.permission.open, onPress: () => void Linking.openSettings() } : undefined;
    banner = <Banner message={strings.permission.body} action={action} onClose={dismissError} />;
  } else if (s.error) {
    banner = <Banner message={strings.errors[s.error]} onClose={dismissError} />;
  } else if (cleared !== null && empty) {
    const undo = () => {
      restoreText(cleared);
      setCleared(null);
    };
    banner = <Banner kind="info" message={strings.studio.cleared} action={{ label: strings.studio.undo, onPress: undo }} onClose={() => setCleared(null)} />;
  }

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <NavigationBar style="light" />
      <Header disabled={!idle} onModel={() => setChoosing(true)} onSettings={() => router.push('/settings')} />
      {empty ? <Empty ready={selected !== null} /> : <Transcript />}
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        {banner}
        {!empty && <TextBar onCleared={setCleared} />}
      </View>
      <Console onNoModel={() => setChoosing(true)} onStart={() => setCleared(null)} />
      <ModelSheet visible={choosing} onClose={() => setChoosing(false)} />
    </View>
  );
}

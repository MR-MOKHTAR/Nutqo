import { Stack, useRouter } from 'expo-router';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Controls } from './controls';
import { LanguagePicker } from './language-picker';
import { Transcript } from './transcript';

import { IconButton } from '@/components/button';
import { ModelCard } from '@/components/model-card';
import { Notice } from '@/components/notice';
import { Text } from '@/components/text';
import { modelById } from '@/models/catalog';
import { models } from '@/models/models';
import { dismissError, fullText, recognition } from '@/speech/recognition';
import { errorMessage } from '@/utils/errors';
import { useStore } from '@/utils/store';

export function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { selected, models: all } = useStore(models);
  const s = useStore(recognition);
  const { status } = all[selected];
  const ready = status === 'installed';
  const empty = s.mode === 'idle' && !fullText(s);

  return (
    <View style={{ flex: 1, paddingBottom: insets.bottom }}>
      <Stack.Screen options={{ headerRight: () => <IconButton icon="language" label="مدیریت زبان‌ها" onPress={() => router.push('/languages')} /> }} />
      <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 12 }}>
        <LanguagePicker disabled={s.mode !== 'idle'} />
        {s.error === 'permission' || s.error === 'permission-blocked' ? (
          <Notice
            message="برای تبدیل گفتار زنده، اپ به اجازهٔ میکروفون نیاز دارد."
            action={s.error === 'permission-blocked' ? 'بازکردن تنظیمات' : undefined}
            onAction={() => void Linking.openSettings()}
            onClose={dismissError}
          />
        ) : (
          s.error && <Notice message={errorMessage(s.error)} onClose={dismissError} />
        )}
        {!ready && status !== 'unknown' && <ModelCard model={modelById(selected)} />}
      </View>
      {empty ? (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 32 }}>
          {ready && (
            <Text color="muted" style={{ textAlign: 'center' }}>
              دکمهٔ میکروفون را بزن و حرف بزن، یا یک فایل صوتی انتخاب کن.
            </Text>
          )}
        </View>
      ) : (
        <Transcript />
      )}
      <Controls ready={ready} modelId={selected} />
    </View>
  );
}

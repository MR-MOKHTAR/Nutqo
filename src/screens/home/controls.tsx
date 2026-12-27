import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Share, ToastAndroid, View } from 'react-native';

import { Button } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { clearText, fullText, microphone, recognition, startLive, stopRecognition, transcribeFile, type RecognitionState } from '@/speech/recognition';
import { useTheme } from '@/theme';
import { clock, percent } from '@/utils/format';
import { useStore } from '@/utils/store';

async function pickFile(modelId: string) {
  const picked = await DocumentPicker.getDocumentAsync({
    // voice messages often come as application/ogg; videos have sound too
    type: ['audio/*', 'video/*', 'application/ogg'],
    // read in place: a copy of a long recording costs time and space
    copyToCacheDirectory: false,
  });
  if (!picked.canceled) await transcribeFile(modelId, picked.assets[0].uri, picked.assets[0].name);
}

export function Controls({ ready, modelId }: { ready: boolean; modelId: string }) {
  const theme = useTheme();
  const s = useStore(recognition);
  return (
    <View style={{ gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderColor: theme.line }}>
      {s.mode === 'idle' && fullText(s) !== '' && <TextActions />}
      {s.mode === 'idle' && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button kind="filled" icon="mic" label="شروع گفتار" disabled={!ready} onPress={() => void startLive(modelId)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button icon="file" label="فایل صوتی" disabled={!ready} onPress={() => void pickFile(modelId)} />
          </View>
        </View>
      )}
      {(s.mode === 'starting' || s.mode === 'live' || s.mode === 'finishing') && <Listening state={s} />}
      {s.mode === 'file' && s.file && <FileProgress file={s.file} />}
    </View>
  );
}

function TextActions() {
  const copy = async () => {
    await Clipboard.setStringAsync(fullText(recognition.get()));
    ToastAndroid.show('متن کپی شد', ToastAndroid.SHORT);
  };
  const clear = () =>
    Alert.alert('پاک کردن متن', 'متن فعلی از اپ پاک می‌شود و برنمی‌گردد.', [
      { text: 'انصراف', style: 'cancel' },
      { text: 'پاک کردن', style: 'destructive', onPress: clearText },
    ]);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
      <Button kind="plain" icon="copy" label="کپی" onPress={() => void copy()} />
      <Button kind="plain" icon="share" label="اشتراک" onPress={() => void Share.share({ message: fullText(recognition.get()) })} />
      <Button kind="plain" icon="delete" label="پاک کردن" onPress={clear} />
    </View>
  );
}

function Listening({ state }: { state: RecognitionState }) {
  const theme = useTheme();
  const { level } = useStore(microphone);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const live = state.mode === 'live';
  const line = live ? `گوش می‌دهم… ${clock((now - state.startedAt) / 1000)}` : state.mode === 'starting' ? 'در حال آماده شدن…' : 'در حال کامل کردن متن…';
  const ring = 64 + (live ? level * 28 : 0);
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ width: 92, height: 92, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: ring, height: ring, borderRadius: ring / 2, backgroundColor: theme.recording, opacity: 0.22 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="پایان گفتار"
          disabled={state.mode === 'finishing'}
          onPress={stopRecognition}
          style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.recording, opacity: live ? 1 : 0.6 }}>
          <View style={{ width: 22, height: 22, borderRadius: 5, backgroundColor: theme.background }} />
        </Pressable>
      </View>
      <Text kind="small" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
        {line}
      </Text>
    </View>
  );
}

function FileProgress({ file }: { file: NonNullable<RecognitionState['file']> }) {
  const share = file.duration > 0 ? file.position / file.duration : 0;
  return (
    <View style={{ gap: 8 }}>
      <Text kind="small" numberOfLines={1}>
        {file.name}
      </Text>
      <ProgressBar share={share} label="پیشرفت تبدیل فایل" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text kind="small" color="muted">
          {file.duration > 0 ? `${percent(share)}، ${clock(file.position)} از ${clock(file.duration)}` : clock(file.position)}
        </Text>
        <Button kind="plain" icon="close" label="توقف" onPress={stopRecognition} />
      </View>
    </View>
  );
}

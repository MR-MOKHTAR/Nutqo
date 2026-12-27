import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FileMeter, LiveMeter } from './meter';
import { RecordButton } from './record-button';

import { IconButton } from '@/components/button';
import { Text } from '@/components/text';
import { language, strings } from '@/i18n';
import { modelById } from '@/models/catalog';
import { langOf, models } from '@/models/models';
import { recognition, startLive, stopRecognition, transcribeFile } from '@/speech/recognition';
import { MAX_WIDTH, radius, spacing, useColors } from '@/theme';
import { clock, percent } from '@/utils/format';
import { useStore } from '@/utils/store';

/** The model that is chosen and the language it listens in. */
function current(): [string, string] | null {
  const { selected, langs } = models.get();
  return selected ? [selected, langOf(modelById(selected), langs)] : null;
}

async function pickFile(model: string, lang: string) {
  const picked = await DocumentPicker.getDocumentAsync({
    // voice messages often come as application/ogg; videos have sound too
    type: ['audio/*', 'video/*', 'application/ogg'],
    // read in place: a copy of a long recording costs time and space
    copyToCacheDirectory: false,
  });
  if (!picked.canceled) await transcribeFile(model, lang, picked.assets[0].uri, picked.assets[0].name);
}

/** The desk of the studio: the meter, and under it a file, the record button and the time. */
export function Console({ onNoModel, onStart }: { onNoModel: () => void; onStart: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const s = useStore(recognition);

  const withModel = (work: (model: string, lang: string) => Promise<void>) => {
    const model = current();
    if (!model) return onNoModel();
    onStart();
    void work(...model);
  };

  const share = s.file && s.file.duration > 0 ? s.file.position / s.file.duration : 0;
  return (
    <View
      style={{
        backgroundColor: colors.console,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        paddingTop: spacing.lg,
        paddingBottom: insets.bottom + spacing.lg,
      }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.xl, gap: spacing.md }}>
        <View style={{ height: 56, justifyContent: 'center' }}>
          {s.mode === 'starting' || s.mode === 'finishing' ? (
            <Text color="consoleMuted" style={{ textAlign: 'center' }}>
              {s.mode === 'starting' ? strings.studio.starting : strings.studio.finishing}
            </Text>
          ) : s.file ? (
            <FileMeter name={s.file.name} share={share} />
          ) : (
            <LiveMeter />
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <IconButton icon="add" size={52} color="consoleInk" fill="consoleRaised" label={strings.studio.addFile} disabled={s.mode !== 'idle'} onPress={() => withModel(pickFile)} />
          </View>
          <RecordButton
            recording={s.mode !== 'idle'}
            disabled={s.mode === 'finishing'}
            onPress={() => (s.mode === 'idle' ? withModel(startLive) : stopRecognition())}
          />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {s.file ? <Reading text={s.file.duration > 0 ? percent(share, language) : clock(s.file.position, language)} /> : <Timer startedAt={s.mode === 'live' ? s.startedAt : null} />}
          </View>
        </View>
      </View>
    </View>
  );
}

function Reading({ text, dim }: { text: string; dim?: boolean }) {
  return (
    <Text kind="heading" color={dim ? 'consoleMuted' : 'consoleInk'} style={{ fontVariant: ['tabular-nums'] }}>
      {text}
    </Text>
  );
}

function Timer({ startedAt }: { startedAt: number | null }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [startedAt]);
  return <Reading dim={startedAt === null} text={clock(startedAt === null ? 0 : (now - startedAt) / 1000, language)} />;
}

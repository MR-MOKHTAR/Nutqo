import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Waveform } from './waveform';

import { IconButton } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { language, languageName, strings } from '@/i18n';
import { modelById } from '@/models/catalog';
import { langOf, models } from '@/models/models';
import { recognition, startLive, stopRecognition, transcribeFile } from '@/speech/recognition';
import { MAX_WIDTH, radius, spacing, TOUCH, useColors, type ColorName } from '@/theme';
import { clock } from '@/utils/format';
import { useStore } from '@/utils/store';

const t = strings.studio;

type Attached = { uri: string; name: string };

async function pickFile(): Promise<Attached | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    // voice messages often come as application/ogg; videos have sound too
    type: ['audio/*', 'video/*', 'application/ogg'],
    // read in place: a copy of a long recording costs time and space
    copyToCacheDirectory: false,
  });
  return picked.canceled ? null : picked.assets[0];
}

/**
 * The bar at the bottom, where everything starts. One row: a file, the model and the microphone.
 * The waveform and the time take that row over while something is recorded or read.
 */
export function Composer({ onModel }: { onModel: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { mode } = useStore(recognition);
  const [file, setFile] = useState<Attached | null>(null);

  /** The chosen model and the language it listens in; without one, it asks for one. */
  const withModel = (work: (model: string, lang: string) => Promise<void>) => {
    const { selected, langs } = models.get();
    if (selected) void work(selected, langOf(modelById(selected), langs));
    else onModel();
  };
  const send = () =>
    withModel((model, lang) => {
      setFile(null);
      return transcribeFile(model, lang, file!.uri, file!.name);
    });

  return (
    <View style={{ backgroundColor: colors.console, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingBottom: insets.bottom }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.xs }}>
        {mode === 'idle' && file && <FileChip name={file.name} onRemove={() => setFile(null)} />}
        <View style={{ height: TOUCH, flexDirection: 'row', alignItems: 'center' }}>
          {mode === 'idle' ? (
            <>
              <IconButton icon="add" color="consoleInk" label={t.addFile} onPress={() => void pickFile().then((picked) => picked && setFile(picked))} />
              <ModelButton onPress={onModel} />
              <View style={{ flex: 1 }} />
              {file ? <KeyButton icon="send" label={t.send} ink="onConsoleAccent" fill="consoleAccent" onPress={send} /> : <IconButton icon="mic" color="consoleInk" label={t.record} onPress={() => withModel(startLive)} />}
            </>
          ) : (
            <Running />
          )}
        </View>
      </View>
    </View>
  );
}

/** The chosen model, by the short name of its language. */
function ModelButton({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  const { selected, langs } = useStore(models);
  const name = selected ? languageName(langOf(modelById(selected), langs)) : t.noModel;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t.chooseModel}: ${name}`}
      onPress={onPress}
      android_ripple={{ color: colors.consoleRaised }}
      style={{ flexShrink: 1, height: 36, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingStart: spacing.md, paddingEnd: spacing.sm, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.consoleRaised }}>
      <Text color="consoleInk" numberOfLines={1} style={{ flexShrink: 1 }}>
        {name}
      </Text>
      <Icon name="open" size={18} color="consoleMuted" />
    </Pressable>
  );
}

function FileChip({ name, onRemove }: { name: string; onRemove: () => void }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingStart: spacing.md, borderRadius: radius.md, backgroundColor: colors.consoleRaised }}>
      <Icon name="audio" size={22} color="consoleAccent" />
      <Text color="consoleInk" numberOfLines={1} ellipsizeMode="middle" style={{ flex: 1 }}>
        {name}
      </Text>
      <IconButton icon="close" color="consoleMuted" label={t.removeFile} onPress={onRemove} />
    </View>
  );
}

/** The one filled button of the bar: it sends a file, or stops what runs. */
function KeyButton({ icon, label, ink, fill, disabled, onPress }: { icon: 'send' | 'stop'; label: string; ink: ColorName; fill: ColorName; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
      {({ pressed }) => (
        <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[fill], opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }}>
          {icon === 'stop' ? <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: colors[ink] }} /> : <Icon name={icon} size={24} color={ink} />}
        </View>
      )}
    </Pressable>
  );
}

function Running() {
  const s = useStore(recognition);
  const waiting = s.mode === 'starting' || s.mode === 'finishing';
  return (
    <>
      <View style={{ flex: 1, height: TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm }}>
        {waiting ? (
          <Text color="consoleMuted" numberOfLines={1}>
            {s.mode === 'starting' ? t.starting : t.finishing}
          </Text>
        ) : (
          <>
            <Time seconds={s.file ? s.file.position : null} startedAt={s.startedAt} />
            <Waveform file={s.file} />
          </>
        )}
      </View>
      <KeyButton icon="stop" label={t.stop} ink="consoleInk" fill="record" disabled={s.mode === 'finishing'} onPress={stopRecognition} />
    </>
  );
}

/** The time in a file, or without `seconds` the time since the recording started. */
function Time({ seconds, startedAt }: { seconds: number | null; startedAt: number }) {
  const live = seconds === null;
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [live]);
  return (
    <Text color="consoleInk" style={{ fontVariant: ['tabular-nums'] }}>
      {clock(seconds ?? (now - startedAt) / 1000, language)}
    </Text>
  );
}

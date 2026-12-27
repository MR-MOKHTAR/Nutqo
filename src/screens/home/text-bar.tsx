import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';

import { IconButton } from '@/components/button';
import { Text } from '@/components/text';
import { language, strings } from '@/i18n';
import { clearText, fullText, recognition } from '@/speech/recognition';
import { countWords } from '@/speech/transcript';
import { TOUCH } from '@/theme';
import { digits } from '@/utils/format';
import { useStore } from '@/utils/store';

const t = strings.studio;

/** What can be done with the text, under it. */
export function TextBar({ onCleared }: { onCleared: (text: string) => void }) {
  const s = useStore(recognition);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const words = countWords(`${fullText(s)} ${s.partial}`);
  const copy = async () => {
    await Clipboard.setStringAsync(fullText(recognition.get()));
    setCopied(true);
  };
  return (
    <View style={{ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center' }}>
      <Text kind="small" color="muted" style={{ flex: 1 }}>
        {copied ? t.copied : t.words(digits(words, language), words === 1)}
      </Text>
      {s.mode === 'idle' && (
        <>
          <IconButton icon={copied ? 'check' : 'copy'} color={copied ? 'accent' : 'ink'} label={t.copy} onPress={() => void copy()} />
          <IconButton icon="share" label={t.share} onPress={() => void Share.share({ message: fullText(recognition.get()) })} />
          <IconButton icon="delete" label={t.clear} onPress={() => onCleared(clearText())} />
        </>
      )}
    </View>
  );
}

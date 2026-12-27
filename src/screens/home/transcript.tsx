import * as Clipboard from 'expo-clipboard';
import { memo, useEffect, useRef, useState } from 'react';
import { FlatList, I18nManager, Share, View } from 'react-native';

import { IconButton } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { conversations } from '@/conversations/conversations';
import type { Part } from '@/conversations/storage';
import { language, list, strings } from '@/i18n';
import { recognition, type RecognitionState } from '@/speech/recognition';
import { blocks, countWords, isRtlText } from '@/speech/transcript';
import { MAX_WIDTH, spacing } from '@/theme';
import { clock, digits } from '@/utils/format';
import { useStore } from '@/utils/store';

type Item =
  | { key: string; kind: 'source'; part: Part }
  /** `solid`: how much of the text is final; the rest is shown paler. */
  | { key: string; kind: 'text'; text: string; solid: number }
  | { key: string; kind: 'actions'; part: Part };

/** A finished part: where it comes from, its text, and what can be done with that. */
function finished(part: Part): Item[] {
  const texts = blocks(part.text).map((text, i): Item => ({ key: `${part.id}-${i}`, kind: 'text', text, solid: text.length }));
  return [{ key: `${part.id}-source`, kind: 'source', part }, ...texts, { key: `${part.id}-actions`, kind: 'actions', part }];
}

/** The part that is being written. */
function running(part: Part, s: RecognitionState): Item[] {
  const texts = blocks(s.text).map((text) => ({ text, solid: text.length }));
  if (s.partial) {
    // unfinished words go on in the line of the final ones
    const last = texts.pop();
    texts.push(last ? { text: `${last.text} ${s.partial}`, solid: last.text.length } : { text: s.partial, solid: 0 });
  }
  return [{ key: `${part.id}-source`, kind: 'source', part }, ...texts.map((x, i): Item => ({ key: `${part.id}-${i}`, kind: 'text', ...x }))];
}

/** The open conversation. */
export function Transcript() {
  const { parts, open } = useStore(conversations);
  const s = useStore(recognition);
  const ref = useRef<FlatList>(null);
  const atEnd = useRef(true);
  const items = parts.flatMap((p) => (p.id === s.part?.id ? running(p, s) : finished(p)));

  return (
    <FlatList
      // another conversation starts where it was left: at its end
      key={open}
      ref={ref}
      data={items}
      keyExtractor={(item) => item.key}
      renderItem={({ item }) => (item.kind === 'text' ? <Block text={item.text} solid={item.solid} /> : item.kind === 'source' ? <Source part={item.part} /> : <Actions part={item.part} />)}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, gap: spacing.md, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
      onScroll={({ nativeEvent: e }) => {
        atEnd.current = e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 80;
      }}
      // follows new text, unless the user has scrolled up to read
      onContentSizeChange={() => {
        if (atEnd.current) ref.current?.scrollToEnd({ animated: false });
      }}
    />
  );
}

function Source({ part }: { part: Part }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md }}>
      <Icon name={part.kind === 'file' ? 'audio' : 'mic'} size={18} color="muted" />
      <Text kind="small" color="muted" numberOfLines={1} ellipsizeMode="middle" style={{ flexShrink: 1 }}>
        {part.name || strings.chats.recording}
      </Text>
    </View>
  );
}

/** A block of text, in its own direction whatever the direction of the app is. */
const Block = memo(function Block({ text, solid }: { text: string; solid: number }) {
  const rtl = isRtlText(text) ?? I18nManager.isRTL;
  return (
    // an invisible mark sets the direction even when the first word is of the other one;
    // `left` means the side where the app's own lines start
    <Text kind="transcript" selectable style={{ textAlign: rtl === I18nManager.isRTL ? 'left' : 'right' }}>
      {(rtl ? '\u200f' : '\u200e') + text.slice(0, solid)}
      {solid < text.length && (
        <Text kind="transcript" color="muted">
          {text.slice(solid)}
        </Text>
      )}
    </Text>
  );
});

function Actions({ part }: { part: Part }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const words = countWords(part.text);
  const copy = async () => {
    await Clipboard.setStringAsync(part.text);
    setCopied(true);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginEnd: -spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text kind="small" color="muted">
          {copied ? strings.studio.copied : list([strings.studio.length(clock(part.seconds, language)), strings.studio.words(digits(words, language), words === 1)])}
        </Text>
        {part.took > 0 && (
          <Text kind="small" color="muted">
            {strings.studio.took(clock(Math.max(1, Math.round(part.took)), language))}
          </Text>
        )}
      </View>
      <IconButton icon={copied ? 'check' : 'copy'} color={copied ? 'accent' : 'muted'} label={strings.studio.copy} onPress={() => void copy()} />
      <IconButton icon="share" color="muted" label={strings.studio.share} onPress={() => void Share.share({ message: part.text })} />
    </View>
  );
}

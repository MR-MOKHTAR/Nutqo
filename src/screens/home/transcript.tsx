import { memo, useRef } from 'react';
import { FlatList, I18nManager } from 'react-native';

import { Text } from '@/components/text';
import { recognition } from '@/speech/recognition';
import { blocks, isRtlText } from '@/speech/transcript';
import { MAX_WIDTH, spacing } from '@/theme';
import { useStore } from '@/utils/store';

/**
 * A block of text, in its own direction whatever the direction of the app is.
 * `solid`: how much of the text is final; the rest is shown paler.
 */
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

export function Transcript() {
  const s = useStore(recognition);
  const list = useRef<FlatList>(null);
  const atEnd = useRef(true);

  const items = [...blocks(s.before), ...blocks(s.text)].map((text) => ({ text, solid: text.length }));
  if (s.partial) {
    // unfinished words go on in the line of the final ones
    const last = s.text ? items.pop() : undefined;
    const text = last ? `${last.text} ${s.partial}` : s.partial;
    items.push({ text, solid: last ? last.text.length : 0 });
  }

  return (
    <FlatList
      ref={list}
      data={items}
      keyExtractor={(_, i) => String(i)}
      renderItem={({ item }) => <Block text={item.text} solid={item.solid} />}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
      onScroll={({ nativeEvent: e }) => {
        atEnd.current = e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 80;
      }}
      // follows new text, unless the user has scrolled up to read
      onContentSizeChange={() => {
        if (atEnd.current && recognition.get().mode !== 'idle') list.current?.scrollToEnd({ animated: false });
      }}
    />
  );
}

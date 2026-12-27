import { memo, useRef } from 'react';
import { FlatList } from 'react-native';

import { Text } from '@/components/text';
import { recognition } from '@/speech/recognition';
import { blocks } from '@/speech/transcript';
import { useStore } from '@/utils/store';

/** Keeps a line right-to-left when it starts with a Latin word or a number. */
const RTL = '\u200f';

/** `solid`: how much of the text is final; the rest is shown paler. */
const Block = memo(function Block({ text, solid }: { text: string; solid: number }) {
  return (
    <Text selectable style={{ fontSize: 18, lineHeight: 34 }}>
      {RTL + text.slice(0, solid)}
      {solid < text.length && <Text color="muted" style={{ fontSize: 18, lineHeight: 34 }}>{text.slice(solid)}</Text>}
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
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 14, width: '100%', maxWidth: 720, alignSelf: 'center' }}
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

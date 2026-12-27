import { Children, Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

/** Rows that belong together, with a line between each two. */
export function Card({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }}>
      {Children.toArray(children).map((child, i) => (
        <Fragment key={i}>
          {i > 0 && <View style={{ height: 1, marginStart: spacing.lg, backgroundColor: colors.line }} />}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

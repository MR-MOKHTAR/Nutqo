import { useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { strings } from '@/i18n';
import { motion, useColors } from '@/theme';

const RING = 84;

/** The one button that starts and stops: a red disc that becomes a square while something runs. */
export function RecordButton({ recording, disabled, onPress }: { recording: boolean; disabled: boolean; onPress: () => void }) {
  const colors = useColors();
  const still = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const size = recording ? 32 : 66;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={recording ? strings.studio.stop : strings.studio.record}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}>
      <Animated.View
        style={{
          width: RING,
          height: RING,
          borderRadius: RING / 2,
          borderWidth: 4,
          borderColor: colors.consoleInk,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.95 : 1 }],
          transitionProperty: ['transform', 'opacity'],
          transitionDuration: still ? 0 : motion.press,
          transitionTimingFunction: 'ease-out',
        }}>
        <Animated.View
          style={{
            width: size,
            height: size,
            borderRadius: recording ? 8 : 33,
            backgroundColor: colors.record,
            transitionProperty: ['width', 'height', 'borderRadius'],
            transitionDuration: still ? 0 : motion.change,
            transitionTimingFunction: 'ease-in-out',
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

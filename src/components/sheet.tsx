import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { IconButton } from './button';
import { Foot } from './foot';
import { Text } from './text';

import { strings } from '@/i18n';
import { MAX_WIDTH, radius, spacing, useColors } from '@/theme';

/** The sheet comes up from below. Not an `entering` animation: those miss a change of height on the way. */
const RISE = {
  animationName: { from: { transform: [{ translateY: 480 }] }, to: { transform: [{ translateY: 0 }] } },
  animationDuration: 260,
  animationTimingFunction: 'ease-out',
} as const;

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

/** A panel over the lower part of the screen; its content is only there while it is open. */
export function Sheet({ visible, title, onClose, children }: Props) {
  const colors = useColors();
  const still = useReducedMotion();
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const listeners = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => listeners.forEach((l) => l.remove());
  }, []);
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: colors.scrim }} />
        <Animated.View
          accessibilityViewIsModal
          style={{ width: '100%', maxWidth: MAX_WIDTH, maxHeight: '85%', alignSelf: 'center', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.paper, ...(still ? null : RISE) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: spacing.xl, paddingEnd: spacing.md, paddingTop: spacing.md }}>
            <Text kind="title" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>
              {title}
            </Text>
            <IconButton icon="close" color="muted" label={strings.close} onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.lg }}>
            {children}
          </ScrollView>
          {/* the keyboard covers the phone's own buttons */}
          {!typing && <Foot />}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

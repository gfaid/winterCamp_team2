// 위에서 잠깐 내려왔다가 사라지는 앱 안의 알림. 약 이름은 넣지 않는다.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon } from '.';
import { makeStyles } from './scale';
import { colors } from './theme';

/** 천천히 읽어도 놓치지 않을 만큼 둔다. */
const SHOWN_MS = 4000;

type Toast = { id: number; text: string };
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Toast | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function showToast(text: string) {
  clearTimeout(timer);
  set({ id: (current?.id ?? 0) + 1, text });
  timer = setTimeout(() => set(null), SHOWN_MS);
  AccessibilityInfo.announceForAccessibility(text);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const getToast = () => current;

/** 앱의 맨 위에 한 번만 둔다. 화면이 바뀌어도 남아 있다. */
export function ToastHost() {
  const toast = useSyncExternalStore(subscribe, getToast, getToast);
  return toast ? <Bubble key={toast.id} text={toast.text} /> : null;
}

function Bubble({ text }: { text: string }) {
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const move = (toValue: number) =>
      Animated.timing(shown, { toValue, duration: 250, useNativeDriver: Platform.OS !== 'web' });
    const moving = Animated.sequence([move(1), Animated.delay(SHOWN_MS - 550), move(0)]);
    moving.start();
    return () => moving.stop();
  }, [shown]);
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] });
  return (
    <Animated.View
      style={[styles.bubble, { marginTop: top }, { opacity: shown, transform: [{ translateY }] }]}
    >
      <Icon name="check" color={colors.surface} />
      <AppText bold style={styles.text}>
        {text}
      </AppText>
    </Animated.View>
  );
}

const useStyles = makeStyles((s) =>
  StyleSheet.create({
    bubble: {
      position: 'absolute',
      top: s(8),
      left: s(16),
      right: s(16),
      maxWidth: s(448),
      marginHorizontal: 'auto',
      flexDirection: 'row',
      alignItems: 'center',
      gap: s(10),
      padding: s(16),
      borderRadius: s(18),
      backgroundColor: colors.text,
      elevation: 6,
      pointerEvents: 'none',
    },
    text: { flex: 1, color: colors.surface },
  }),
);

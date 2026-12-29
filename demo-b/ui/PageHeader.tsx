import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { Logo } from './Art';
import { Icon } from './Icon';
import { colors, MIN_TOUCH_HEIGHT, pageGlow, shadow } from './theme';

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** 로고 대신 둘 버튼 */
  aside?: ReactNode;
};

/** 화면 맨 위의 큰 제목. 모든 화면이 같은 모양을 쓴다. */
export function PageHeader({ title, subtitle, onBack, aside }: Props) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top + 16 }]}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="뒤로"
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Icon name="back" strokeWidth={2.3} />
        </Pressable>
      ) : null}
      <View style={styles.text}>
        <AppText variant="title">{title}</AppText>
        {subtitle ? <AppText tone="muted">{subtitle}</AppText> : null}
      </View>
      {aside ?? <Logo />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 76,
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.background,
    ...pageGlow,
  },
  back: {
    width: MIN_TOUCH_HEIGHT,
    height: MIN_TOUCH_HEIGHT,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.neutralPressed },
  text: { flex: 1 },
});

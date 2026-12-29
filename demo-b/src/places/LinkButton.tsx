import { Pressable, StyleSheet } from 'react-native';

import { AppText, colors, Icon, type IconName, MIN_TOUCH_HEIGHT, radius } from '@/ui';

/**
 * 바깥으로 나가는 버튼. 미리보기 창에서는 window.open이 막혀 있어 진짜 링크(<a>)로 그린다.
 * href는 react-native-web이 웹에서만 받는 속성이다.
 */
export function LinkButton({ label, href, icon }: { label: string; href: string; icon: IconName }) {
  const link = {
    href,
    hrefAttrs: href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {},
  };
  return (
    <Pressable
      {...link}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} size={22} color={colors.accent} />
      <AppText bold tone="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH_HEIGHT,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.neutral,
  },
  pressed: { backgroundColor: colors.neutralPressed },
});

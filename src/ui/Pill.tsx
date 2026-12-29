import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { colors, MIN_TOUCH_HEIGHT, radius } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  /** outline: 흰 바탕에 얇은 테두리, link: 글자만 */
  variant?: 'neutral' | 'outline' | 'link';
  icon?: IconName;
  disabled?: boolean;
  accessibilityLabel?: string;
  expanded?: boolean;
};

/** 줄 옆에 붙는 작은 버튼. 작아 보여도 누를 수 있는 높이는 56이다. */
export function Pill({
  label,
  onPress,
  variant = 'outline',
  icon,
  disabled,
  accessibilityLabel,
  expanded,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-expanded={expanded}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[styles.touch, disabled && styles.inactive]}
    >
      {({ pressed }) => (
        <View style={[styles.pill, styles[variant], pressed && styles.pressed]}>
          {icon ? <Icon name={icon} size={18} /> : null}
          <AppText
            variant="caption"
            bold={variant !== 'link'}
            tone={variant === 'link' ? 'muted' : 'default'}
          >
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: { minHeight: MIN_TOUCH_HEIGHT, justifyContent: 'center' },
  pill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  neutral: { backgroundColor: colors.neutral, borderColor: colors.neutral },
  outline: { backgroundColor: colors.surface, borderColor: colors.border },
  link: { borderColor: 'transparent', paddingHorizontal: 0 },
  pressed: { opacity: 0.6 },
  inactive: { opacity: 0.5 },
});

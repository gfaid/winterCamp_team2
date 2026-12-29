import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { colors, MIN_TOUCH_HEIGHT, radius, shadow } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  /** 한 화면에 primary는 하나만 둔다. */
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  accessibilityLabel?: string;
  flex?: boolean;
};

const LABEL_TONE = {
  primary: 'onPrimary',
  secondary: 'primary',
  outline: 'default',
  danger: 'danger',
} as const;

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  accessibilityHint,
  accessibilityLabel,
  flex,
}: Props) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        flex && styles.flex,
        pressed && (variant === 'primary' ? styles.primaryPressed : styles.pressed),
        disabled && !loading && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onPrimary : colors.accent} />
      ) : (
        <>
          {icon ? (
            <Icon
              name={icon}
              size={22}
              color={variant === 'secondary' ? colors.accent : colors.text}
            />
          ) : null}
          <AppText bold tone={disabled ? 'muted' : LABEL_TONE[variant]} style={styles.label}>
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_HEIGHT,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  flex: { flex: 1 },
  label: { textAlign: 'center', flexShrink: 1 },
  primary: { backgroundColor: colors.primary, ...shadow.button },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  secondary: { backgroundColor: colors.neutral },
  outline: { backgroundColor: colors.surface, borderColor: colors.border },
  danger: { backgroundColor: colors.surface, borderColor: colors.border },
  pressed: { backgroundColor: colors.neutralPressed },
  inactive: { backgroundColor: '#EFE8E0', borderColor: 'transparent', boxShadow: 'none' },
});

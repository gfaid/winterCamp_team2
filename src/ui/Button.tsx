import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { colors, fonts, fontSize, MIN_TOUCH_HEIGHT, radius, spacing } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  /** 한 화면에 primary는 하나만 둔다. */
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  accessibilityLabel?: string;
  flex?: boolean;
};

const LABEL_TONE = {
  primary: 'onPrimary',
  secondary: 'default',
  outline: 'primary',
  danger: 'danger',
} as const;

export function Button({
  label,
  onPress,
  variant = 'primary',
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
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onPrimary : colors.primary} />
      ) : (
        <AppText
          bold
          tone={LABEL_TONE[variant]}
          style={[styles.label, variant === 'primary' && styles.primaryLabel]}
        >
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_HEIGHT,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  flex: { flex: 1 },
  label: { textAlign: 'center' },
  primaryLabel: { fontFamily: fonts.display, fontSize: fontSize.bodyLarge },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  secondary: { backgroundColor: colors.neutral, borderColor: colors.neutral },
  outline: { backgroundColor: colors.surface, borderColor: colors.primary },
  danger: { backgroundColor: colors.surface, borderColor: colors.border },
  pressed: { backgroundColor: colors.neutralPressed },
  inactive: { opacity: 0.5 },
});

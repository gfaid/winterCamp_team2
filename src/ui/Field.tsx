import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { AppText } from './AppText';
import { colors, fontSize, MIN_TOUCH_HEIGHT, radius, spacing } from './theme';

type Props = TextInputProps & { label: string; error?: string | null };

export function Field({ label, error, style, multiline, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      <AppText bold>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        {...rest}
        style={[styles.input, multiline && styles.multiline, !!error && styles.invalid, style]}
      />
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  input: {
    minHeight: MIN_TOUCH_HEIGHT,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  multiline: { minHeight: 140, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
});

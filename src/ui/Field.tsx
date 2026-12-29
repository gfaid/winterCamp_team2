import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { colors, fonts, fontSize, MIN_TOUCH_HEIGHT, radius, spacing } from './theme';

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

type SearchProps = Omit<TextInputProps, 'style'> & { label: string };

/** 돋보기가 붙은 둥근 검색 칸 */
export function SearchField({ label, ...rest }: SearchProps) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={22} color={colors.textMuted} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        returnKeyType="search"
        {...rest}
        style={styles.searchInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  input: {
    minHeight: MIN_TOUCH_HEIGHT,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  multiline: { minHeight: 140, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  search: {
    flex: 1,
    minHeight: MIN_TOUCH_HEIGHT,
    paddingLeft: 14,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: MIN_TOUCH_HEIGHT,
    paddingRight: 14,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
    color: colors.text,
  },
});

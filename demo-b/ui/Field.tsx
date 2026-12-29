import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { colors, fonts, fontSize, MIN_TOUCH_HEIGHT, radius, shadow, spacing } from './theme';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
  /** 옆에 버튼만 있는 좁은 곳에서 숨긴다. 화면을 읽어 주는 기능에는 그대로 전달한다. */
  hideLabel?: boolean;
};

export function Field({ label, error, hideLabel, style, multiline, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      {hideLabel ? null : <AppText bold>{label}</AppText>}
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
export function SearchField({ label, onFocus, onBlur, ...rest }: SearchProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused && styles.searchOn]}>
      <Icon name="search" size={24} color={colors.primary} strokeWidth={2.4} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        returnKeyType="search"
        {...rest}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={styles.searchInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  input: {
    minHeight: MIN_TOUCH_HEIGHT,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
    color: colors.text,
    outlineColor: colors.accent,
    backgroundColor: colors.field,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  search: {
    flex: 1,
    minHeight: MIN_TOUCH_HEIGHT,
    paddingLeft: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchOn: { borderColor: colors.accent },
  searchInput: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.sm,
    minHeight: MIN_TOUCH_HEIGHT,
    paddingRight: 14,
    backgroundColor: 'transparent',
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
    color: colors.text,
    // 누른 표시는 돋보기까지 감싼 바깥 테두리가 대신한다.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
});

import { Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts, fontSize } from './theme';

type Props = TextProps & {
  /** key: 핵심 문장과 질문, heading: 구역 제목, caption: 날짜와 출처 */
  variant?: 'caption' | 'body' | 'bodyLarge' | 'heading' | 'key' | 'title';
  tone?: 'default' | 'muted' | 'danger' | 'primary' | 'onPrimary' | 'warning';
  bold?: boolean;
};

const toneColor = {
  default: colors.text,
  muted: colors.textMuted,
  danger: colors.danger,
  primary: colors.accent,
  onPrimary: colors.onPrimary,
  warning: colors.warningText,
};

// 낱말 중간에서 줄이 바뀌지 않게 한다.
const keepWords =
  Platform.OS === 'web'
    ? ({ wordBreak: 'keep-all', overflowWrap: 'anywhere' } as TextStyle)
    : undefined;

export function AppText({ variant = 'body', tone = 'default', bold, style, ...rest }: Props) {
  const isHeading = variant === 'title' || variant === 'heading';
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      lineBreakStrategyIOS="hangul-word"
      {...rest}
      style={[
        styles[variant],
        { color: toneColor[tone] },
        (bold || variant === 'key') && !isHeading && styles.bold,
        keepWords,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  caption: {
    fontFamily: fonts.regular,
    fontSize: fontSize.caption,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
    lineHeight: 28,
    letterSpacing: -0.27,
  },
  bodyLarge: {
    fontFamily: fonts.regular,
    fontSize: fontSize.bodyLarge,
    lineHeight: 30,
    letterSpacing: -0.28,
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: fontSize.heading,
    lineHeight: 29,
    letterSpacing: -0.6,
  },
  key: { fontFamily: fonts.bold, fontSize: fontSize.key, lineHeight: 34, letterSpacing: -0.7 },
  title: { fontFamily: fonts.display, fontSize: fontSize.title, lineHeight: 37, letterSpacing: -1 },
  bold: { fontFamily: fonts.bold },
});

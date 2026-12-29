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
  primary: colors.primary,
  onPrimary: colors.onPrimary,
  warning: colors.warningText,
};

// 낱말 중간에서 줄이 바뀌지 않게 한다.
const keepWords = Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as TextStyle) : undefined;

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
  caption: { fontFamily: fonts.regular, fontSize: fontSize.caption, lineHeight: 23 },
  body: { fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 27 },
  bodyLarge: { fontFamily: fonts.regular, fontSize: fontSize.bodyLarge, lineHeight: 29 },
  heading: { fontFamily: fonts.display, fontSize: fontSize.heading, lineHeight: 29 },
  key: { fontFamily: fonts.bold, fontSize: fontSize.key, lineHeight: 34 },
  title: { fontFamily: fonts.display, fontSize: fontSize.title, lineHeight: 37 },
  bold: { fontFamily: fonts.bold },
});

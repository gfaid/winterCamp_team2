import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fontSize } from './theme';

type Props = TextProps & {
  /** key: 핵심 문장과 질문 */
  variant?: 'body' | 'bodyLarge' | 'key' | 'title';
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

export function AppText({ variant = 'body', tone = 'default', bold, style, ...rest }: Props) {
  return (
    <Text
      accessibilityRole={variant === 'title' ? 'header' : undefined}
      lineBreakStrategyIOS="hangul-word"
      {...rest}
      style={[
        styles[variant],
        { color: toneColor[tone] },
        (bold || variant === 'title' || variant === 'key') && styles.bold,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  body: { fontSize: fontSize.body, lineHeight: 28 },
  bodyLarge: { fontSize: fontSize.bodyLarge, lineHeight: 30 },
  key: { fontSize: fontSize.key, lineHeight: 38 },
  title: { fontSize: fontSize.title, lineHeight: 42 },
  bold: { fontWeight: '700' },
});

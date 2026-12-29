import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radius, spacing } from './theme';

type Props = ViewProps & { tone?: 'default' | 'soft' | 'warning' | 'danger' };

const background = {
  default: colors.background,
  soft: colors.primarySoft,
  warning: colors.warningSoft,
  danger: colors.dangerSoft,
};

/** 구역(Section) 안에서 따로 눈에 띄어야 하는 상자 */
export function Card({ tone = 'default', style, ...rest }: Props) {
  return <View {...rest} style={[styles.card, { backgroundColor: background[tone] }, style]} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: spacing.md, gap: 12 },
});

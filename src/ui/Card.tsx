import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radius, spacing } from './theme';

type Props = ViewProps & { tone?: 'default' | 'soft' | 'warning' | 'danger' };

const background = {
  default: colors.surface,
  soft: colors.primarySoft,
  warning: colors.warningSoft,
  danger: colors.dangerSoft,
};

export function Card({ tone = 'default', style, ...rest }: Props) {
  return <View {...rest} style={[styles.card, { backgroundColor: background[tone] }, style]} />;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
});

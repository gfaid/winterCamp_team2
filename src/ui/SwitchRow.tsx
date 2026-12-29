import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { colors, spacing } from './theme';

type Props = {
  label: string;
  caption?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

/** 줄 전체를 눌러 켜고 끈다. Section(flush) 안에 둔다. */
export function SwitchRow({
  label,
  caption,
  value,
  onChange,
  disabled,
  accessibilityLabel,
}: Props) {
  return (
    <Pressable
      role="switch"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={caption}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <View style={styles.text}>
        <AppText>{label}</AppText>
        {caption ? (
          <AppText variant="caption" tone="muted">
            {caption}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={styles.thumb} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 76,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  text: { flex: 1 },
  track: {
    width: 50,
    height: 30,
    padding: 3,
    borderRadius: 15,
    backgroundColor: colors.chevron,
    alignItems: 'flex-start',
  },
  trackOn: { backgroundColor: colors.primary, alignItems: 'flex-end' },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface },
});

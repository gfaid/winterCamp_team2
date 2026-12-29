import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { colors, MIN_TOUCH_HEIGHT } from './theme';

type Props = {
  label: string;
  caption?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function Checkbox({ label, caption, checked, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={caption ? `${label}, ${caption}` : label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.checked]}>
        {checked ? <Icon name="check" size={20} strokeWidth={3} /> : null}
      </View>
      <View style={styles.label}>
        <AppText bold={!!caption}>{label}</AppText>
        {caption ? (
          <AppText variant="caption" tone="muted">
            {caption}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { flex: 1 },
});

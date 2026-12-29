import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from './AppText';
import { colors, MIN_TOUCH_HEIGHT, spacing } from './theme';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/** 색만으로 구분하지 않게 켜짐/꺼짐을 글자로도 보여 준다. */
export function SwitchRow({ label, value, onChange, disabled }: Props) {
  return (
    <View style={styles.row}>
      <AppText style={styles.label}>{label}</AppText>
      <AppText tone="muted" accessible={false}>
        {value ? '켜짐' : '꺼짐'}
      </AppText>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flex: 1 },
});

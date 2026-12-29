import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { colors, MIN_TOUCH_HEIGHT, radius, spacing } from './theme';

type Props<T extends string | number> = {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  /** 바로 위에 같은 글이 있으면 숨긴다. 화면을 읽어 주는 기능에는 그대로 전달한다. */
  hideLabel?: boolean;
};

/** 여러 개 중 하나를 고른다. */
export function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  hideLabel,
}: Props<T>) {
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {hideLabel ? null : <AppText bold>{label}</AppText>}
      <View style={styles.options}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              aria-checked={checked}
              onPress={() => onChange(option.value)}
              style={[styles.option, checked && styles.checked]}
            >
              <AppText bold={checked} tone={checked ? 'onPrimary' : 'default'}>
                {checked ? `✓ ${option.label}` : option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: MIN_TOUCH_HEIGHT,
    minWidth: 64,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checked: { borderColor: colors.selected, backgroundColor: colors.selected },
});

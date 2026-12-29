import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { colors, MIN_TOUCH_HEIGHT } from './theme';

type Props<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** 한 줄로 붙은 탭 모양의 고르기 */
export function Segments<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.track}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            aria-checked={on}
            onPress={() => onChange(option.value)}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <AppText bold tone={on ? 'primary' : 'muted'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 옆으로 넘기는 둥근 고르기 버튼 */
export function Chips<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      contentContainerStyle={styles.chips}
      style={styles.chipScroll}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            aria-checked={on}
            onPress={() => onChange(option.value)}
            style={styles.chipTouch}
          >
            <View style={[styles.chip, on && styles.chipOn]}>
              <AppText variant="caption" bold tone={on ? 'primary' : 'muted'}>
                {on ? `✓ ${option.label}` : option.label}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 5,
    borderRadius: 20,
    backgroundColor: colors.track,
  },
  segment: {
    flex: 1,
    minHeight: MIN_TOUCH_HEIGHT - 6,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: { backgroundColor: colors.surface, boxShadow: '0 2px 8px rgba(120,78,36,.12)' },
  chipScroll: { flexGrow: 0, marginHorizontal: -16 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chipTouch: { minHeight: MIN_TOUCH_HEIGHT, justifyContent: 'center' },
  chip: {
    minHeight: 44,
    paddingHorizontal: 17,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.selected, borderColor: colors.primary },
});

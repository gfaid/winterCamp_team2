import { StyleSheet, View } from 'react-native';

import { AppText, Button, spacing } from '@/ui';

import { MAX_RADIUS_M, MIN_RADIUS_M, RADIUS_STEP_M } from './regions';

type Props = { value: number; onChange: (value: number) => void; disabled?: boolean };

export function RadiusStepper({ value, onChange, disabled }: Props) {
  return (
    <View style={styles.wrap}>
      <AppText bold accessibilityLiveRegion="polite">
        알림 거리: {value}m
      </AppText>
      <View style={styles.row}>
        <Button
          label="좁게"
          accessibilityLabel={`알림 거리 ${RADIUS_STEP_M}미터 좁게`}
          variant="secondary"
          flex
          disabled={disabled || value <= MIN_RADIUS_M}
          onPress={() => onChange(Math.max(MIN_RADIUS_M, value - RADIUS_STEP_M))}
        />
        <Button
          label="넓게"
          accessibilityLabel={`알림 거리 ${RADIUS_STEP_M}미터 넓게`}
          variant="secondary"
          flex
          disabled={disabled || value >= MAX_RADIUS_M}
          onPress={() => onChange(Math.min(MAX_RADIUS_M, value + RADIUS_STEP_M))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
});

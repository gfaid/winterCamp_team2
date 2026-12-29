import { StyleSheet, View } from 'react-native';

import { AppText, Art, Block, Button, ConfirmButton, Section, spacing, SwitchRow } from '@/ui';

import { RadiusStepper } from './RadiusStepper';
import type { ArrivalHospital } from './regions';

type Props = {
  hospital: ArrivalHospital;
  busy: boolean;
  starting: boolean;
  onChange: (change: { radiusM: number; alertEnabled: boolean }) => void;
  onRemove: () => void;
  onStart: () => void;
  /** 데모 모드에서만 넘긴다. */
  onSimulate?: () => void;
};

export function HospitalCard({
  hospital,
  busy,
  starting,
  onChange,
  onRemove,
  onStart,
  onSimulate,
}: Props) {
  const { name, address, radiusM, alertEnabled } = hospital;

  return (
    <Section flush>
      <View style={styles.head}>
        <Art name="clinic" size={40} />
        <View style={styles.fill}>
          <AppText variant="heading">{name}</AppText>
          {address ? (
            <AppText variant="caption" tone="muted">
              {address}
            </AppText>
          ) : null}
        </View>
      </View>
      <SwitchRow
        label="도착 알림"
        caption="병원에 도착하면 알려 드려요"
        accessibilityLabel={`${name} 도착 알림`}
        value={alertEnabled}
        disabled={busy}
        onChange={(value) => onChange({ radiusM, alertEnabled: value })}
      />
      <Block>
        <RadiusStepper
          value={radiusM}
          disabled={busy}
          onChange={(value) => onChange({ radiusM: value, alertEnabled })}
        />
      </Block>
      <Block>
        <Button
          label="이 병원에서 진료 시작"
          accessibilityLabel={`${name}에서 진료 시작`}
          variant="outline"
          loading={starting}
          onPress={onStart}
        />
        {onSimulate ? (
          <Button
            label="도착 시뮬레이션"
            accessibilityLabel={`${name} 도착 시뮬레이션`}
            variant="secondary"
            onPress={onSimulate}
          />
        ) : null}
        <ConfirmButton
          label="병원 지우기"
          accessibilityLabel={`${name} 지우기`}
          question="내 목록에서 지울까요?"
          confirmLabel="네, 지울게요"
          loading={busy}
          onConfirm={onRemove}
        />
      </Block>
    </Section>
  );
}

const styles = StyleSheet.create({
  head: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  fill: { flex: 1 },
});

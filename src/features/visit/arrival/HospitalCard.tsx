import { useState } from 'react';

import { AppText, Button, Card } from '@/ui';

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
  const [confirming, setConfirming] = useState(false);
  const { name, address, radiusM, alertEnabled } = hospital;

  return (
    <Card>
      <AppText variant="bodyLarge" bold accessibilityRole="header">
        {name}
      </AppText>
      {address ? <AppText tone="muted">{address}</AppText> : null}
      <AppText bold>도착 알림: {alertEnabled ? '켜짐' : '꺼짐'}</AppText>
      <Button
        label={alertEnabled ? '도착 알림 끄기' : '도착 알림 켜기'}
        accessibilityLabel={`${name} 도착 알림 ${alertEnabled ? '끄기' : '켜기'}`}
        variant="secondary"
        disabled={busy}
        onPress={() => onChange({ radiusM, alertEnabled: !alertEnabled })}
      />
      <RadiusStepper
        value={radiusM}
        disabled={busy}
        onChange={(value) => onChange({ radiusM: value, alertEnabled })}
      />
      <Button
        label="이 병원에서 진료 시작"
        accessibilityLabel={`${name}에서 진료 시작`}
        variant="secondary"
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
      {confirming ? (
        <>
          <AppText>내 목록에서 지울까요?</AppText>
          <Button
            label="네, 지울게요"
            accessibilityLabel={`${name} 지우기 확인`}
            variant="danger"
            loading={busy}
            onPress={onRemove}
          />
          <Button label="그만두기" variant="secondary" onPress={() => setConfirming(false)} />
        </>
      ) : (
        <Button
          label="병원 지우기"
          accessibilityLabel={`${name} 지우기`}
          variant="danger"
          disabled={busy}
          onPress={() => setConfirming(true)}
        />
      )}
    </Card>
  );
}

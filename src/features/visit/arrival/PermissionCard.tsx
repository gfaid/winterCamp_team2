import { AppText, Button, Notice, Section } from '@/ui';

import type { useArrivalPermissions } from './permissions';

const MANUAL = '허용하지 않아도 ‘진료 시작’을 눌러 똑같이 쓸 수 있어요.';

export function PermissionCard({ state }: { state: ReturnType<typeof useArrivalPermissions> }) {
  const { supported, permissions, granted, asked, blocked, requesting } = state;

  if (!supported) {
    return (
      <Section>
        <Notice message="도착 알림은 휴대폰 앱에서만 받을 수 있어요. 진료는 직접 시작해 주세요." />
      </Section>
    );
  }
  if (!permissions) return null;
  if (granted) {
    return (
      <Section>
        <Notice tone="soft" message="도착 알림에 필요한 권한이 모두 켜져 있어요." />
      </Section>
    );
  }

  return (
    <Section title="도착 알림을 받으려면">
      <AppText>
        병원에 도착한 것을 알려 드리려면 위치와 알림 허용이 필요해요. 앱을 닫아 두어도 알 수 있게
        위치는 ‘항상 허용’을 골라 주세요. 위치는 도착 알림에만 써요. 녹음은 저절로 시작하지 않아요.
      </AppText>
      <AppText>{MANUAL}</AppText>
      {asked ? (
        <Notice message="아직 켜지지 않은 권한이 있어요. 그동안은 ‘진료 시작’을 눌러 주세요." />
      ) : null}
      <Button
        label="도착 알림 허용하기"
        variant="secondary"
        loading={requesting}
        onPress={() => void state.request()}
      />
      {blocked || asked ? (
        <Button label="휴대폰 설정 열기" variant="secondary" onPress={state.openSettings} />
      ) : null}
    </Section>
  );
}

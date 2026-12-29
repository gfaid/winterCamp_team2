import { EmptyState, Screen } from '@/ui';

/** 빈 화면(0단계). 파트1 담당. */
export default function HospitalsScreen() {
  return (
    <Screen>
      <EmptyState title="병원과 도착 알림" message="아직 준비 중이에요." />
    </Screen>
  );
}

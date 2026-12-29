import { EmptyState, Screen } from '@/ui';

/** 빈 화면(0단계). 파트2 담당. */
export default function RecordsScreen() {
  return (
    <Screen>
      <EmptyState title="진료 기록" message="아직 준비 중이에요." />
    </Screen>
  );
}

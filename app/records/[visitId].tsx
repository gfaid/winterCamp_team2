import { EmptyState, Screen } from '@/ui';

/** 빈 화면(0단계). 파트2 담당. */
export default function RecordDetailScreen() {
  return (
    <Screen>
      <EmptyState title="진료 요약" message="아직 준비 중이에요." />
    </Screen>
  );
}

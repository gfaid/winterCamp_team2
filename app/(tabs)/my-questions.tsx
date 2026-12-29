import { EmptyState, Screen } from '@/ui';

/** 빈 화면(0단계). 파트3 담당. */
export default function QuestionsTab() {
  return (
    <Screen>
      <EmptyState title="담아 둔 질문" message="아직 준비 중이에요." />
    </Screen>
  );
}

import { useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { usePlan } from '@/features/family/api';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { ArtTile, ErrorState, Loading, Row, Screen, Section } from '@/ui';

import { planName } from './plans';
import { PlanSection } from './PlanSection';

/** 가족 플랜 관리. 기존 화면 위에 요금제 줄을 더했다. */
export function PlanScreen() {
  const router = useRouter();
  const { userId } = useSession();
  useRefreshOnFocus(['family']);
  const plan = usePlan();

  const error = plan.error;
  if (error && plan.data === undefined) {
    return (
      <ErrorState
        message={errorMessage(error)}
        onRetry={() => {
          void plan.refetch();
        }}
      />
    );
  }
  if (plan.data === undefined || !userId) return <Loading />;
  return (
    <Screen>
      <Section flush>
        <Row
          left={<ArtTile name="people" tint="sun" />}
          title={`${planName(plan.data)} 요금제`}
          caption="요금제 설명을 보고 고를 수 있어요"
          onPress={() => router.push('/family/pricing')}
        />
      </Section>
      <PlanSection plan={plan.data} me={userId} />
    </Screen>
  );
}

import { useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { useLinks, usePlan } from '@/features/family/api';
import { PlanSection } from '@/features/family/PlanSection';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { ArtTile, ErrorState, Loading, Row, Screen, Section } from '@/ui';

import { planName } from './plans';

/** 가족 플랜 관리. 기존 화면 위에 요금제 줄을 더했다. */
export function PlanScreen() {
  const router = useRouter();
  const { userId } = useSession();
  useRefreshOnFocus(['family']);
  const plan = usePlan();
  const links = useLinks();

  const error = plan.error ?? links.error;
  if (error && (plan.data === undefined || !links.data)) {
    return (
      <ErrorState
        message={errorMessage(error)}
        onRetry={() => {
          void plan.refetch();
          void links.refetch();
        }}
      />
    );
  }
  if (plan.data === undefined || !links.data || !userId) return <Loading />;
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
      <PlanSection plan={plan.data} links={links.data} me={userId} />
    </Screen>
  );
}

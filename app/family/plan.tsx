import { useSession } from '@/contracts';
import { useLinks, usePlan } from '@/features/family/api';
import { PlanSection } from '@/features/family/PlanSection';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { ErrorState, Loading, Screen } from '@/ui';

/** 가족 플랜: 만들기, 초대, 인원, 나가기 */
export default function PlanScreen() {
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
      <PlanSection plan={plan.data} links={links.data} me={userId} />
    </Screen>
  );
}

import { useRouter } from 'expo-router';

import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Button, Card, ErrorState, Loading, Screen } from '@/ui';

import { useSession } from '../account/session';
import { useLinks, usePlan } from './api';
import { GuardianCard, WardCard } from './LinkCards';
import { groupLinks } from './links';
import { PlanSection } from './PlanSection';

export function FamilyScreen() {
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

  const { received, wards, guardians } = groupLinks(links.data, userId);
  return (
    <Screen>
      {received.map((link) => (
        <Card key={link.id} tone="soft">
          <AppText bold>
            {link.guardianId === userId ? link.wardName : link.guardianName}님이 가족 연결을 요청했어요
          </AppText>
          <Button
            label="요청 확인하기"
            onPress={() => router.push({ pathname: '/family/link/[linkId]', params: { linkId: link.id } })}
          />
        </Card>
      ))}
      {wards.length > 0 ? <AppText variant="title">내가 돌보는 사람</AppText> : null}
      {wards.map((link) => (
        <WardCard key={link.id} link={link} />
      ))}
      {guardians.length > 0 ? <AppText variant="title">나를 돌보는 사람</AppText> : null}
      {guardians.map((link) => (
        <GuardianCard key={link.id} link={link} />
      ))}
      <AppText variant="title">가족 플랜</AppText>
      <AppText>같은 플랜에 있어도, 가족 연결을 수락해야만 기록이 보여요.</AppText>
      <PlanSection plan={plan.data} links={links.data} me={userId} />
    </Screen>
  );
}

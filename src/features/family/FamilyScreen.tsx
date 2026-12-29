import { useRouter } from 'expo-router';

import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Art, Button, Card, ErrorState, Loading, Row, Screen, Section } from '@/ui';

import { useSession } from '../account/session';
import { useLinks, usePlan } from './api';
import { type FamilyLink, groupLinks, openRoles, relationLabel } from './links';

const WAITING = '답을 기다리고 있어요';

function sharedText({ share }: FamilyLink): string {
  const items = [share.summary && '진료 요약', share.questions && '질문'].filter(Boolean);
  return items.length > 0 ? `${items.join('과 ')}을 함께 봐요` : '지금은 함께 보는 것이 없어요';
}

export function FamilyScreen() {
  const router = useRouter();
  const { userId, displayName } = useSession();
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
  const openShare = (link: FamilyLink) =>
    router.push({ pathname: '/family/share/[linkId]', params: { linkId: link.id } });
  // 아직 어느 쪽으로도 연결하지 않은 가족
  const notLinked = (plan.data?.members ?? []).filter(
    (member) =>
      member.userId !== userId && openRoles(links.data, userId, member.userId).length === 2,
  );
  return (
    <Screen>
      {received.length > 0 ? (
        <Section>
          {received.map((link) => (
            <Card key={link.id} tone="soft">
              <AppText bold>
                {link.guardianId === userId ? link.wardName : link.guardianName}님이 가족 연결을
                요청했어요
              </AppText>
              <Button
                label="요청 확인하기"
                onPress={() =>
                  router.push({ pathname: '/family/link/[linkId]', params: { linkId: link.id } })
                }
              />
            </Card>
          ))}
        </Section>
      ) : null}
      <Section flush>
        <Row
          left={<Art name="person" size={46} />}
          title={displayName}
          badge="나"
          caption="내 건강 정보"
          onPress={() => router.push('/settings/health')}
        />
        {notLinked.map((member) => (
          <Row
            key={member.userId}
            left={<Art name="person" size={46} />}
            title={member.name}
            caption="아직 연결하지 않았어요. 눌러서 연결해 주세요."
            accessibilityLabel={`${member.name}님과 가족 연결하기`}
            onPress={() =>
              router.push({
                pathname: '/family/connect/[userId]',
                params: { userId: member.userId },
              })
            }
          />
        ))}
      </Section>
      {wards.length > 0 ? (
        <Section flush title="내가 돌보는 사람">
          {wards.map((link) => (
            <Row
              key={link.id}
              left={<Art name="person" size={46} />}
              title={link.wardName}
              caption={
                link.status === 'pending'
                  ? WAITING
                  : `나는 ${link.wardName}님의 ${relationLabel(link.relation)}`
              }
              onPress={() => openShare(link)}
            />
          ))}
        </Section>
      ) : null}
      {guardians.length > 0 ? (
        <Section flush title="나를 돌보는 사람">
          {guardians.map((link) => (
            <Row
              key={link.id}
              left={<Art name="person" size={46} />}
              title={link.guardianName}
              badge={relationLabel(link.relation)}
              caption={link.status === 'pending' ? WAITING : sharedText(link)}
              onPress={() => openShare(link)}
            />
          ))}
        </Section>
      ) : null}
      <Section flush>
        <Row
          title="가족 플랜"
          caption={
            plan.data
              ? `${plan.data.members.length}명 이용 중, 최대 ${plan.data.maxMembers}명`
              : '초대 코드로 들어가거나 새로 만들어요'
          }
          onPress={() => router.push('/family/plan')}
        />
      </Section>
    </Screen>
  );
}

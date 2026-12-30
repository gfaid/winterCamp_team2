import { type Href, useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { useLinks, usePlan } from '@/features/family/api';
import { type FamilyLink, groupLinks, openRoles, relationLabel } from '@/features/family/links';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Art,
  ArtTile,
  Button,
  Card,
  ErrorState,
  Loading,
  Row,
  Screen,
  Section,
} from '@/ui';
import { agoText } from '@b/lib/time';

import { MAX_GUARDIANS, useGuardianIds } from './guardians';
import { currentSize, planName } from './plans';
import { postsKey, usePosts } from './usePosts';

const WAITING = '답을 기다리고 있어요';

function sharedText({ share }: FamilyLink): string {
  const items = [
    share.summary && '요약',
    share.questions && '질문',
    share.arrival && '도착 알림',
    share.audio && '녹음',
  ].filter(Boolean);
  return items.length > 0 ? `함께 보기: ${items.join(', ')}` : '지금은 함께 보는 것이 없어요';
}

export function FamilyScreen() {
  const router = useRouter();
  const { userId } = useSession();
  useRefreshOnFocus(['family']);
  useRefreshOnFocus(postsKey);
  const plan = usePlan();
  const links = useLinks();
  const posts = usePosts();
  const familyGuardians = useGuardianIds(userId);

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
  const members = plan.data?.members ?? [];
  const nameOf = (id: string) => members.find((member) => member.userId === id)?.name ?? '가족';
  const openShare = (link: FamilyLink) =>
    router.push({ pathname: '/family/share/[linkId]', params: { linkId: link.id } });
  const notLinked = members.filter(
    (member) =>
      member.userId !== userId && openRoles(links.data, userId, member.userId).length === 2,
  );
  const notice = posts.data?.filter((post) => post.kind === 'notice').at(-1);
  const chat = posts.data?.filter((post) => post.kind === 'chat').at(-1);
  const alone = wards.length + guardians.length + notLinked.length === 0;
  return (
    <Screen>
      {received.map((link) => (
        <Section key={link.id}>
          <Card tone="soft">
            <AppText bold>
              {link.guardianId === userId ? link.wardName : link.guardianName}님이 가족 연결을
              요청했어요
            </AppText>
            <Button
              label="요청 확인하기"
              variant="outline"
              onPress={() =>
                router.push({ pathname: '/family/link/[linkId]', params: { linkId: link.id } })
              }
            />
          </Card>
        </Section>
      ))}

      {plan.data ? (
        <Section title="가족 대화">
          {notice ? (
            <Card tone="warning" style={{ gap: 2 }}>
              <AppText variant="caption" bold tone="warning">
                공지 · {nameOf(notice.authorId)} · {agoText(notice.createdAt)}
              </AppText>
              <AppText bold>{notice.body}</AppText>
            </Card>
          ) : null}
          {chat ? (
            <Row
              inset
              left={<Art name="person" size={48} />}
              over={`${nameOf(chat.authorId)} · ${agoText(chat.createdAt)}`}
              title={chat.body}
            />
          ) : (
            <AppText tone="muted">아직 나눈 이야기가 없어요.</AppText>
          )}
          <Button
            label="대화 열기"
            icon="chat"
            variant="secondary"
            onPress={() => router.push('/family/talk')}
          />
        </Section>
      ) : null}

      {wards.length > 0 ? (
        <Section flush title="내가 돌보는 사람">
          {wards.map((link) => (
            <Row
              key={link.id}
              left={<Art name="person" size={48} />}
              title={link.wardName}
              caption={
                link.status === 'pending'
                  ? WAITING
                  : `나는 ${link.wardName}님의 ${relationLabel(link.relation)}\n${sharedText(link)}`
              }
              accessibilityLabel={`${link.wardName}, 내가 돌보는 사람`}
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
              left={<Art name="person" size={48} />}
              title={link.guardianName}
              badge={relationLabel(link.relation)}
              caption={link.status === 'pending' ? WAITING : sharedText(link)}
              accessibilityLabel={`${link.guardianName}, 나를 돌보는 사람, 공유 내용 바꾸기`}
              onPress={() => openShare(link)}
            />
          ))}
        </Section>
      ) : null}
      <Section>
        {alone ? (
          <AppText tone="muted">가족을 추가하면 진료 요약과 질문을 함께 볼 수 있어요.</AppText>
        ) : null}
        {notLinked.map((member) => (
          <Row
            key={member.userId}
            inset
            left={<Art name="person" size={48} />}
            title={member.name}
            caption="아직 연결하지 않았어요"
            accessibilityLabel={`${member.name}님과 가족 연결하기`}
            onPress={() =>
              router.push({
                pathname: '/family/connect/[userId]',
                params: { userId: member.userId },
              })
            }
          />
        ))}
        <Button label="가족 추가" icon="plus" onPress={() => router.push('/family/add' as Href)} />
      </Section>
      <Section flush>
        {plan.data && familyGuardians.data ? (
          <Row
            left={<ArtTile name="health" tint="coral" />}
            title={`보호자 ${MAX_GUARDIANS}명 중 ${familyGuardians.data.length}명`}
            caption={
              familyGuardians.data.map((id) => `${nameOf(id)}님`).join(', ') ||
              '한 가족에 보호자는 최대 2명이에요'
            }
          />
        ) : null}
        <Row
          left={<ArtTile name="people" tint="sun" />}
          title={`${planName(plan.data)} 요금제`}
          caption={
            plan.data
              ? `${members.length}명 이용 중, 최대 ${currentSize(plan.data)}명`
              : '가족과 함께 쓰려면 요금제를 골라 주세요'
          }
          onPress={() => router.push('/family/pricing' as Href)}
        />
        <Row
          left={<ArtTile name="shield" tint="mint" />}
          title="플랜 관리"
          caption={plan.data ? '함께 쓰는 사람, 초대 코드, 나가기' : '받은 초대 코드로 들어가기'}
          onPress={() => router.push('/family/plan')}
        />
      </Section>
    </Screen>
  );
}

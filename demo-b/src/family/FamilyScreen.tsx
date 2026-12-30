import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { type Member, usePlan } from '@/features/family/api';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Art,
  ArtTile,
  Block,
  Button,
  Card,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
} from '@/ui';
import { agoText } from '@b/lib/time';
import { openProfile, useVisiting } from '@b/profile/profile';

import { MAX_GUARDIANS, useGuardianIds } from './guardians';
import { currentSize, planName } from './plans';
import { postsKey, usePosts } from './usePosts';

export function FamilyScreen() {
  const router = useRouter();
  const { userId } = useSession();
  useRefreshOnFocus(['family']);
  useRefreshOnFocus(postsKey);
  const plan = usePlan();
  const guardians = useGuardianIds();
  const posts = usePosts();
  const visiting = useVisiting();
  const [failed, setFailed] = useState(false);

  const error = plan.error ?? guardians.error;
  if (error && (plan.data === undefined || !guardians.data)) {
    return (
      <ErrorState
        message={errorMessage(error)}
        onRetry={() => {
          void plan.refetch();
          void guardians.refetch();
        }}
      />
    );
  }
  if (plan.data === undefined || !guardians.data || !userId) return <Loading />;

  const members = plan.data?.members ?? [];
  const nameOf = (id: string) => members.find((member) => member.userId === id)?.name ?? '가족';
  const iGuard = guardians.data.includes(userId);
  const wards = members.filter((member) => !guardians.data.includes(member.userId));
  const others = members.filter(
    (member) => member.userId !== userId && (!iGuard || guardians.data.includes(member.userId)),
  );
  const notice = posts.data?.filter((post) => post.kind === 'notice').at(-1);
  const chat = posts.data?.filter((post) => post.kind === 'chat').at(-1);
  const open = async (member: Member) => {
    setFailed(false);
    if (await openProfile({ id: member.userId, name: member.name })) router.push('/ward');
    else setFailed(true);
  };
  return (
    <Screen>
      {iGuard && wards.length > 0 ? (
        <Section flush title="내가 돌보는 사람" aside="누르면 그 사람 프로필이 열려요">
          {wards.map((member) => (
            <Row
              key={member.userId}
              left={<Art name="person" size={48} />}
              title={member.name}
              caption="모든 기록을 보고 대신 쓸 수 있어요"
              accessibilityLabel={`${member.name}님 프로필 열기`}
              onPress={() => void open(member)}
            />
          ))}
          {failed ? (
            <Block>
              <Notice tone="danger" message="프로필을 열지 못했어요. 다시 눌러 주세요." />
            </Block>
          ) : null}
        </Section>
      ) : null}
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

      {others.length > 0 ? (
        <Section flush title={iGuard ? '함께 돌보는 보호자' : '우리 가족'}>
          {others.map((member) => (
            <Row
              key={member.userId}
              left={<Art name="person" size={48} />}
              title={member.name}
              badge={guardians.data.includes(member.userId) ? '보호자' : undefined}
            />
          ))}
        </Section>
      ) : null}
      {visiting ? (
        <Section>
          <AppText tone="muted">
            보호자, 초대, 요금제는 {visiting.wardName}님이 직접 로그인해야 바꿀 수 있어요.
          </AppText>
        </Section>
      ) : (
        <>
          <Section>
            {members.length < 2 ? (
              <AppText tone="muted">가족을 추가하면 보호자가 기록을 함께 챙길 수 있어요.</AppText>
            ) : null}
            <Button
              label="가족 추가"
              icon="plus"
              variant="secondary"
              onPress={() => router.push('/family/add' as Href)}
            />
          </Section>
          <Section flush>
            {plan.data ? (
              <Row
                left={<ArtTile name="health" tint="coral" />}
                title={`보호자 ${MAX_GUARDIANS}명 중 ${guardians.data.length}명`}
                caption={
                  guardians.data.map((id) => `${nameOf(id)}님`).join(', ') ||
                  '보호자를 정하면 나머지 가족을 돌볼 수 있어요'
                }
                onPress={() => router.push('/family/guardians' as Href)}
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
              caption={
                plan.data ? '함께 쓰는 사람, 초대 코드, 나가기' : '받은 초대 코드로 들어가기'
              }
              onPress={() => router.push('/family/plan')}
            />
          </Section>
        </>
      )}
    </Screen>
  );
}

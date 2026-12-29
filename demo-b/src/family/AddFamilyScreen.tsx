import { useRouter } from 'expo-router';
import { Share as ShareSheet } from 'react-native';

import { useSession } from '@/contracts';
import { useFamilyAction, useLinks, usePlan } from '@/features/family/api';
import { openRoles } from '@/features/family/links';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Art,
  Button,
  Card,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
} from '@/ui';

/** 새 가족 초대. 플랜을 만든 사람만 코드를 만들 수 있다. */
function Invite() {
  const invite = useFamilyAction(async () => {
    const [row] = await unwrap(supabase.rpc('create_invite'));
    if (!row) throw new Error('empty');
    return row.code;
  });
  const code = invite.data;
  return (
    <>
      <AppText tone="muted">
        가족이 앱에 가입한 뒤 이 코드를 적으면 같은 플랜에 들어와요. 그다음 연결할 수 있어요.
      </AppText>
      {code ? (
        <Card tone="soft">
          <AppText>24시간 동안 한 사람만 쓸 수 있어요</AppText>
          <AppText
            variant="key"
            selectable
            accessibilityLabel={`초대 코드 ${code.split('').join(' ')}`}
          >
            {code.slice(0, 5)}-{code.slice(5)}
          </AppText>
          <Button
            label="코드 보내기"
            onPress={() =>
              void ShareSheet.share({
                message: `CareMate 가족 플랜 초대 코드: ${code}\n앱의 '가족' 화면에 적어 주세요.`,
              }).catch(() => undefined)
            }
          />
        </Card>
      ) : null}
      {invite.isError ? <Notice tone="danger" message={errorMessage(invite.error)} /> : null}
      <Button
        label={code ? '새 코드 만들기' : '초대 코드 만들기'}
        variant="secondary"
        loading={invite.isPending}
        onPress={() => invite.mutate()}
      />
    </>
  );
}

/** 가족 추가: 같은 플랜의 가족과 연결하거나, 새 가족을 초대한다. */
export function AddFamilyScreen() {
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

  if (!plan.data) {
    return (
      <Screen>
        <Section title="먼저 가족 플랜이 필요해요">
          <AppText>요금제를 골라 플랜을 만들거나, 받은 초대 코드로 들어가 주세요.</AppText>
          <Button label="요금제 고르기" onPress={() => router.push('/family/pricing')} />
          <Button
            label="초대 코드가 있어요"
            variant="secondary"
            onPress={() => router.push('/family/plan')}
          />
        </Section>
      </Screen>
    );
  }

  const { members, maxMembers, ownerId } = plan.data;
  const open = members.filter(
    (member) => member.userId !== userId && openRoles(links.data, userId, member.userId).length > 0,
  );
  const owner = members.find((member) => member.userId === ownerId);
  return (
    <Screen>
      {members.length > 1 ? (
        <Section flush title="같은 플랜의 가족과 연결하기">
          {open.length === 0 ? (
            <Row title="모두 연결했어요" caption="새 가족은 아래에서 초대해 주세요" />
          ) : null}
          {open.map((member) => (
            <Row
              key={member.userId}
              left={<Art name="person" size={48} />}
              title={member.name}
              caption="누르면 보여 줄 내용을 고르고 연결해요"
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
      ) : null}
      <Section title="새 가족 초대하기">
        {ownerId !== userId ? (
          <AppText>
            초대 코드는 플랜을 만든 {owner?.name ?? '가족'}님만 만들 수 있어요. 코드를 부탁해
            주세요.
          </AppText>
        ) : members.length >= maxMembers ? (
          <>
            <AppText>자리가 모두 찼어요. ({maxMembers}명)</AppText>
            <Button
              label="요금제 보기"
              variant="secondary"
              onPress={() => router.push('/family/pricing')}
            />
          </>
        ) : (
          <Invite />
        )}
      </Section>
    </Screen>
  );
}

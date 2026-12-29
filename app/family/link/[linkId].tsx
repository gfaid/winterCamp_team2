import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { useFamilyAction, useLinks } from '@/features/family/api';
import { relationLabel } from '@/features/family/links';
import { notify } from '@/features/notifications/api';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Screen,
  Section,
} from '@/ui';

/** 받은 연결 요청에 답한다. 알림을 누르면 여기로 온다. */
export default function LinkRequestScreen() {
  const router = useRouter();
  const { linkId } = useLocalSearchParams<{ linkId: string }>();
  const { userId } = useSession();
  useRefreshOnFocus(['family', 'links']);
  const links = useLinks();
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);

  const respond = useFamilyAction(async (accept: boolean) => {
    await unwrap(
      supabase.rpc('respond_link', {
        link_id: linkId,
        accept,
        guardian_confirmed: guardianConfirmed,
      }),
    );
    if (accept) void notify('link_accepted', { linkId });
  });

  if (links.isError)
    return <ErrorState message={errorMessage(links.error)} onRetry={() => void links.refetch()} />;
  if (!links.data || !userId) return <Loading />;
  const link = links.data.find((item) => item.id === linkId);
  const done = () => router.replace('/family');
  if (!link || link.status === 'accepted' || link.requestedBy === userId) {
    return (
      <Screen footer={<Button label="가족 화면으로" onPress={done} />}>
        <EmptyState
          title={
            !link
              ? '취소되었거나 끝난 요청이에요'
              : link.status === 'accepted'
                ? '가족 연결이 완료됐어요'
                : '답을 기다리고 있어요'
          }
        />
      </Screen>
    );
  }

  const iAmWard = link.wardId === userId;
  const other = iAmWard ? link.guardianName : link.wardName;
  const answer = (accept: boolean) => respond.mutate(accept, { onSuccess: done });
  return (
    <Screen
      footer={
        <>
          <Button
            label="수락하기"
            disabled={(link.wardIsMinor && !guardianConfirmed) || respond.isPending}
            loading={respond.isPending && respond.variables}
            onPress={() => answer(true)}
          />
          <Button
            label="거절하기"
            variant="secondary"
            disabled={respond.isPending}
            onPress={() => answer(false)}
          />
        </>
      }
    >
      <Section>
        <AppText variant="title">{other}님이 가족 연결을 요청했어요</AppText>
        <AppText variant="bodyLarge">
          {iAmWard
            ? `${other}님은 나의 ${relationLabel(link.relation)}이고, 나를 돌보고 싶어 해요.`
            : `${other}님이 나에게 돌봄을 부탁했어요. 나는 ${other}님의 ${relationLabel(link.relation)}이에요.`}
        </AppText>
        <Card>
          <AppText bold>
            {iAmWard ? `수락하면 ${other}님이 볼 수 있어요` : '수락하면 볼 수 있어요'}
          </AppText>
          <AppText>· 진료 요약</AppText>
          <AppText>· 물어볼 질문</AppText>
          <AppText tone="muted">
            녹음과 병원 도착 알림은 꺼져 있어요.{' '}
            {iAmWard ? '가족 화면에서 언제든 바꾸거나 끊을 수 있어요.' : `${other}님이 정해요.`}
          </AppText>
        </Card>
        {link.wardIsMinor ? (
          <Card tone="warning">
            <AppText bold>
              {iAmWard ? '아직 미성년이라' : `${link.wardName}님이 미성년이라`} 법정대리인 확인이
              필요해요.
            </AppText>
            <Checkbox
              label="법정대리인이 이 연결을 확인했어요"
              checked={guardianConfirmed}
              onChange={setGuardianConfirmed}
            />
            <AppText tone="warning">실제 서비스에서는 본인 확인이 필요해요</AppText>
          </Card>
        ) : null}
        {respond.isError ? <Notice tone="danger" message={errorMessage(respond.error)} /> : null}
      </Section>
    </Screen>
  );
}

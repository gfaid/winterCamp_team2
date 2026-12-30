import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { useFamilyAction, useLinks } from '@/features/family/api';
import { type FamilyLink, relationLabel, type Share } from '@/features/family/links';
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

import { familyError } from './guardians';
import { ShareSwitches } from './ShareSwitches';

function Answer({ link, me, onDone }: { link: FamilyLink; me: string; onDone: () => void }) {
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);
  const [share, setShare] = useState<Share>(link.share);
  const iAmWard = link.wardId === me;
  const other = iAmWard ? link.guardianName : link.wardName;

  const respond = useFamilyAction(async (accept: boolean) => {
    // 수락하기 전에 고른 내용을 먼저 저장한다. 잠깐이라도 더 많이 보이지 않게 한다.
    if (accept && iAmWard) {
      await unwrap(supabase.rpc('update_share', { link_id: link.id, ...share }));
    }
    await unwrap(
      supabase.rpc('respond_link', {
        link_id: link.id,
        accept,
        guardian_confirmed: guardianConfirmed,
      }),
    );
    if (accept) void notify('link_accepted', { linkId: link.id });
  });
  const answer = (accept: boolean) => respond.mutate(accept, { onSuccess: onDone });

  return (
    <Screen
      footer={
        <>
          {respond.isError ? <Notice tone="danger" message={familyError(respond.error)} /> : null}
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
      <Section title={`${other}님이 가족 연결을 요청했어요`}>
        <AppText variant="bodyLarge">
          {iAmWard
            ? `${other}님은 나의 ${relationLabel(link.relation)}이고, 나를 돌보고 싶어 해요.`
            : `${other}님이 나에게 돌봄을 부탁했어요. 나는 ${other}님의 ${relationLabel(link.relation)}이에요.`}
        </AppText>
      </Section>
      {iAmWard ? (
        <Section flush title={`${other}님에게 보여 줄 내용`} aside="언제든 바꿀 수 있어요">
          <ShareSwitches value={share} onChange={setShare} />
        </Section>
      ) : (
        <Section title="수락하면 보고 대신 적을 수 있어요">
          {link.share.summary ? <AppText>• 진료 요약, 약, 일정</AppText> : null}
          {link.share.questions ? <AppText>• 물어볼 질문</AppText> : null}
          {link.share.arrival ? <AppText>• 병원 도착 알림 (보기만)</AppText> : null}
          {link.share.audio ? <AppText>• 진료 녹음 (듣기만)</AppText> : null}
          {Object.values(link.share).some(Boolean) ? null : (
            <AppText>{other}님이 아직 보여 줄 내용을 고르지 않았어요.</AppText>
          )}
        </Section>
      )}
      {link.wardIsMinor ? (
        <Section>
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
        </Section>
      ) : null}
    </Screen>
  );
}

/** 받은 연결 요청에 답한다. 알림을 누르면 여기로 온다. */
export function LinkRequestScreen() {
  const router = useRouter();
  const { linkId } = useLocalSearchParams<{ linkId: string }>();
  const { userId } = useSession();
  useRefreshOnFocus(['family', 'links']);
  const links = useLinks();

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
  return <Answer key={link.id} link={link} me={userId} onDone={done} />;
}

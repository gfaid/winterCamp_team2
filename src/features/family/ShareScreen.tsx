import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { errorMessage, unwrap } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Art,
  Button,
  ConfirmButton,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
  SwitchRow,
} from '@/ui';

import { useSession } from '../account/session';
import { useFamilyAction, useLinks } from './api';
import { type FamilyLink, relationLabel, type Share } from './links';

function Revoke({ link, other }: { link: FamilyLink; other: string }) {
  const revoke = useFamilyAction(() => unwrap(supabase.rpc('revoke_link', { link_id: link.id })));
  const pending = link.status === 'pending';
  return (
    <Section>
      {revoke.isError ? <Notice tone="danger" message={errorMessage(revoke.error)} /> : null}
      <ConfirmButton
        label={pending ? '요청 취소하기' : '연결 끊기'}
        accessibilityLabel={`${other}님과의 ${pending ? '요청 취소하기' : '연결 끊기'}`}
        question={
          pending
            ? '보낸 요청을 취소할까요?'
            : `${other}님과 연결을 끊을까요? 바로 기록을 볼 수 없게 돼요.`
        }
        confirmLabel={pending ? '네, 취소할게요' : '네, 끊을게요'}
        loading={revoke.isPending}
        onConfirm={() => revoke.mutate()}
      />
    </Section>
  );
}

/** 내가 돌보는 사람 */
function WardSection({ link }: { link: FamilyLink }) {
  const router = useRouter();
  const params = { patientId: link.wardId };
  if (link.status === 'pending') {
    return (
      <Section>
        <AppText>답을 기다리고 있어요.</AppText>
      </Section>
    );
  }
  return (
    <Section flush title="함께 보는 내용">
      {link.share.summary ? (
        <Row
          title="진료 기록 보기"
          accessibilityLabel={`${link.wardName}님의 진료 기록 보기`}
          onPress={() => router.push({ pathname: '/records', params })}
        />
      ) : (
        <Row title="진료 기록" caption={`${link.wardName}님이 진료 요약 공유를 꺼 두었어요.`} />
      )}
      {link.share.questions ? (
        <Row
          title="물어볼 질문 보기"
          accessibilityLabel={`${link.wardName}님이 물어볼 질문 보기`}
          onPress={() => router.push({ pathname: '/questions', params })}
        />
      ) : null}
    </Section>
  );
}

const SHARES: { key: keyof Share; label: string; caption: string }[] = [
  { key: 'summary', label: '진료 요약', caption: '대화 전체 글은 보이지 않아요' },
  { key: 'questions', label: '물어볼 질문', caption: '질문을 함께 보고 담아 줄 수 있어요' },
  { key: 'arrival', label: '병원 도착 알림', caption: '병원에 도착하면 알려 줘요' },
  { key: 'audio', label: '진료 녹음', caption: '켜야만 들을 수 있어요' },
];

/** 나를 돌보는 사람과 공유 스위치. 바꿀 수 있는 것은 피보호자뿐이다. */
function GuardianSection({ link }: { link: FamilyLink }) {
  const save = useFamilyAction((share: Share) =>
    unwrap(supabase.rpc('update_share', { link_id: link.id, ...share })),
  );
  if (link.status === 'pending') {
    return (
      <Section>
        <AppText>답을 기다리고 있어요.</AppText>
      </Section>
    );
  }
  // 저장하는 동안에는 바꾸려는 값을 보여 주고, 실패하면 원래 값으로 돌아간다.
  const share = save.isPending ? save.variables : link.share;
  return (
    <>
      {save.isError ? (
        <Section>
          <Notice tone="danger" message={errorMessage(save.error)} />
        </Section>
      ) : null}
      <Section flush title={`${link.guardianName}님에게 공유하는 내용`}>
        {SHARES.map(({ key, label, caption }) => (
          <SwitchRow
            key={key}
            label={label}
            caption={caption}
            value={share[key]}
            disabled={save.isPending}
            onChange={(value) => save.mutate({ ...link.share, [key]: value })}
          />
        ))}
      </Section>
    </>
  );
}

/** 가족 한 사람과의 연결. 돌봄을 받는 쪽이면 공유를 바꾸고, 돌보는 쪽이면 기록으로 간다. */
export function ShareScreen({ linkId }: { linkId: string }) {
  const router = useRouter();
  const { userId } = useSession();
  useRefreshOnFocus(['family', 'links']);
  const links = useLinks();

  if (!links.data && links.isError) {
    return <ErrorState message={errorMessage(links.error)} onRetry={() => void links.refetch()} />;
  }
  if (!links.data || !userId) return <Loading />;
  const link = links.data.find((item) => item.id === linkId);
  if (!link) {
    return (
      <Screen
        footer={
          <Button
            label="가족 화면으로"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/family'))}
          />
        }
      >
        <EmptyState title="연결이 끝났어요" message="더는 서로의 기록을 볼 수 없어요." />
      </Screen>
    );
  }

  const iAmWard = link.wardId === userId;
  const other = iAmWard ? link.guardianName : link.wardName;
  return (
    <Screen>
      <Section>
        <View style={styles.person}>
          <Art name="person" size={54} />
          <View style={styles.fill}>
            <AppText variant="heading">{other}님</AppText>
            <AppText variant="caption" tone="muted">
              {iAmWard
                ? `${other}님은 나의 ${relationLabel(link.relation)}`
                : `나는 ${other}님의 ${relationLabel(link.relation)}`}
            </AppText>
          </View>
        </View>
      </Section>
      {iAmWard ? <GuardianSection link={link} /> : <WardSection link={link} />}
      <Revoke link={link} other={other} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fill: { flex: 1 },
});

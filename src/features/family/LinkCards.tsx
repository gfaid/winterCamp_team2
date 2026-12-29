import { useRouter } from 'expo-router';

import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import { AppText, Button, Card, ConfirmButton, Notice, SwitchRow } from '@/ui';

import { useFamilyAction } from './api';
import { type FamilyLink, relationLabel, type Share } from './links';

function Revoke({ link, other }: { link: FamilyLink; other: string }) {
  const revoke = useFamilyAction(() => unwrap(supabase.rpc('revoke_link', { link_id: link.id })));
  const pending = link.status === 'pending';
  return (
    <>
      {revoke.isError ? <Notice tone="danger" message={errorMessage(revoke.error)} /> : null}
      <ConfirmButton
        label={pending ? '요청 취소하기' : '연결 끊기'}
        accessibilityLabel={`${other}님과의 ${pending ? '요청 취소하기' : '연결 끊기'}`}
        question={
          pending ? '보낸 요청을 취소할까요?' : `${other}님과 연결을 끊을까요? 바로 기록을 볼 수 없게 돼요.`
        }
        confirmLabel={pending ? '네, 취소할게요' : '네, 끊을게요'}
        loading={revoke.isPending}
        onConfirm={() => revoke.mutate()}
      />
    </>
  );
}

/** 내가 돌보는 사람 */
export function WardCard({ link }: { link: FamilyLink }) {
  const router = useRouter();
  const params = { patientId: link.wardId };
  return (
    <Card>
      <AppText variant="bodyLarge" bold>
        {link.wardName}님
      </AppText>
      <AppText tone="muted">나는 {link.wardName}님의 {relationLabel(link.relation)}</AppText>
      {link.status === 'pending' ? <AppText>답을 기다리고 있어요.</AppText> : null}
      {link.status === 'accepted' && link.share.summary ? (
        <Button
          label="진료 기록 보기"
          accessibilityLabel={`${link.wardName}님의 진료 기록 보기`}
          variant="secondary"
          onPress={() => router.push({ pathname: '/records', params })}
        />
      ) : null}
      {link.status === 'accepted' && link.share.questions ? (
        <Button
          label="물어볼 질문 보기"
          accessibilityLabel={`${link.wardName}님이 물어볼 질문 보기`}
          variant="secondary"
          onPress={() => router.push({ pathname: '/questions', params })}
        />
      ) : null}
      {link.status === 'accepted' && !link.share.summary ? (
        <AppText>{link.wardName}님이 진료 요약 공유를 꺼 두었어요.</AppText>
      ) : null}
      <Revoke link={link} other={link.wardName} />
    </Card>
  );
}

const SHARES: { key: keyof Share; label: string }[] = [
  { key: 'summary', label: '진료 요약' },
  { key: 'questions', label: '물어볼 질문' },
  { key: 'audio', label: '진료 녹음' },
  { key: 'arrival', label: '병원 도착 알림' },
];

/** 나를 돌보는 사람과 공유 스위치. 바꿀 수 있는 것은 피보호자뿐이다. */
export function GuardianCard({ link }: { link: FamilyLink }) {
  const save = useFamilyAction((share: Share) =>
    unwrap(supabase.rpc('update_share', { link_id: link.id, ...share })),
  );
  // 저장하는 동안에는 바꾸려는 값을 보여 주고, 실패하면 원래 값으로 돌아간다.
  const share = save.isPending ? save.variables : link.share;
  return (
    <Card>
      <AppText variant="bodyLarge" bold>
        {link.guardianName}님
      </AppText>
      <AppText tone="muted">{link.guardianName}님은 나의 {relationLabel(link.relation)}</AppText>
      {link.status === 'pending' ? (
        <AppText>답을 기다리고 있어요.</AppText>
      ) : (
        <>
          <AppText bold>{link.guardianName}님에게 보여 줄 것</AppText>
          {SHARES.map(({ key, label }) => (
            <SwitchRow
              key={key}
              label={label}
              value={share[key]}
              disabled={save.isPending}
              onChange={(value) => save.mutate({ ...link.share, [key]: value })}
            />
          ))}
          <AppText tone="muted">대화 전체 내용은 가족에게 보이지 않아요.</AppText>
          {save.isError ? <Notice tone="danger" message={errorMessage(save.error)} /> : null}
        </>
      )}
      <Revoke link={link} other={link.guardianName} />
    </Card>
  );
}

import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import { startVisitManually, useSession, useWards } from '@/contracts';
import { homeKey, type LatestVisit, useHome } from '@/features/account/home';
import { markRead, notificationsKey, useNotifications } from '@/features/notifications/api';
import { errorMessage } from '@/lib/errorMessage';
import { formatDate } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Button, Card, ErrorState, Loading, Notice, Screen } from '@/ui';

function VisitText({ visit }: { visit: LatestVisit }) {
  return (
    <>
      <AppText tone="muted">
        {formatDate(visit.date)}
        {visit.hospitalName ? ` · ${visit.hospitalName}` : ''}
      </AppText>
      {visit.firstSentence ? <AppText variant="key">{visit.firstSentence}</AppText> : null}
      <AppText tone="muted">AI가 정리했어요</AppText>
    </>
  );
}

export default function HomeTab() {
  const router = useRouter();
  const { userId, displayName } = useSession();
  const wards = useWards();
  useRefreshOnFocus(homeKey);
  useRefreshOnFocus(notificationsKey);
  const home = useHome(userId, wards);
  const { data: notifications } = useNotifications();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(false);

  const start = async () => {
    setStarting(true);
    setStartError(false);
    try {
      const { visitId } = await startVisitManually();
      router.push({ pathname: '/visit/[visitId]', params: { visitId } });
    } catch {
      setStartError(true);
    } finally {
      setStarting(false);
    }
  };

  const openRecord = (visitId: string) =>
    router.push({ pathname: '/records/[visitId]', params: { visitId } });
  const unread = (notifications ?? []).filter((item) => !item.read);
  const data = home.data;
  return (
    <Screen>
      <AppText variant="title">{displayName}님, 안녕하세요</AppText>
      {startError ? (
        <Notice tone="danger" message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요." />
      ) : null}
      <Button label="진료 시작" loading={starting} onPress={() => void start()} />

      {unread.length > 0 ? (
        <Card tone="soft">
          <AppText variant="bodyLarge" bold>
            새 소식 {unread.length}개
          </AppText>
          {unread.slice(0, 3).map((item) => (
            <Button
              key={item.id}
              label={item.body}
              variant="secondary"
              onPress={() => {
                void markRead(item.id);
                router.push((item.path ?? '/settings/notifications') as Href);
              }}
            />
          ))}
          {unread.length > 3 ? (
            <Button label="모두 보기" variant="secondary" onPress={() => router.push('/settings/notifications')} />
          ) : null}
        </Card>
      ) : null}

      {!data && home.isError ? (
        <ErrorState message={errorMessage(home.error)} onRetry={() => void home.refetch()} />
      ) : null}
      {!data && home.isPending ? <Loading /> : null}
      {data ? (
        <>
          {data.nextVisit ? (
            <Card>
              <AppText variant="bodyLarge" bold>
                다음 진료일
              </AppText>
              <AppText variant="key">{formatDate(data.nextVisit.date)}</AppText>
              {!data.nextVisit.confirmed ? (
                <>
                  <AppText tone="warning" bold>
                    확인 안 됨. AI가 대화에서 찾은 날짜예요.
                  </AppText>
                  <Button
                    label="날짜 확인하기"
                    variant="secondary"
                    onPress={() => openRecord(data.nextVisit!.visitId)}
                  />
                </>
              ) : null}
            </Card>
          ) : null}
          <Card>
            <AppText variant="bodyLarge" bold>
              담아 둔 질문 {data.questionCount}개
            </AppText>
            <Button
              label={data.questionCount > 0 ? '질문 보기' : '물어볼 질문 적기'}
              variant="secondary"
              onPress={() => router.push('/questions')}
            />
          </Card>
          <Card>
            <AppText variant="bodyLarge" bold>
              최근 진료
            </AppText>
            {data.latest ? (
              <>
                <VisitText visit={data.latest} />
                <Button label="요약 보기" variant="secondary" onPress={() => openRecord(data.latest!.visitId)} />
              </>
            ) : (
              <AppText>아직 진료 기록이 없어요.</AppText>
            )}
          </Card>
          {data.wards.map((ward) => (
            <Card key={ward.userId}>
              <AppText variant="bodyLarge" bold>
                {ward.displayName}님의 최근 진료
              </AppText>
              {ward.latest ? <VisitText visit={ward.latest} /> : <AppText>아직 볼 수 있는 진료 기록이 없어요.</AppText>}
              {ward.latest ? (
                <Button
                  label="기록 보기"
                  accessibilityLabel={`${ward.displayName}님의 진료 기록 보기`}
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/records', params: { patientId: ward.userId } })}
                />
              ) : null}
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

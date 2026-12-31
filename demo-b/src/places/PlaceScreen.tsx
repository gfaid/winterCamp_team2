import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getVisitContext, startVisitManually, useSession } from '@/contracts';
import { homeKey } from '@/features/account/home';
import { formatDate } from '@/features/records/model/format';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  Badge,
  Block,
  Button,
  ConfirmButton,
  DateTile,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Pill,
  Row,
  Screen,
  Section,
} from '@/ui';
import { tabHref } from '@b/profile/profile';
import { upcoming } from '@b/calendar/events';
import { useEvents } from '@b/calendar/useEvents';
import { clock, dayText, distanceText, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';
import { recordsKey, useRecords } from '@b/records/useRecords';

import { AlertSheet } from './AlertSheet';
import { ArrivalSheet } from './ArrivalSheet';
import { CallSheet, DirectionsSheet } from './ContactSheets';
import { around, distanceM, NEAR_M, wayText } from './geo';
import { PlaceMap } from './map/PlaceMap';
import { useMyLocation } from './location';
import { type Place, sampleQueue } from './places';
import { ReserveSheet } from './ReserveSheet';
import { usePlace, usePlaceMutations } from './usePlaces';

const SHOWN = 3;

function Queue({ place }: { place: Place }) {
  const now = useNow();
  if (!place.sample) {
    return (
      <Section title="대기">
        <AppText tone="muted">
          이 병원은 대기 인원을 알려 주지 않아요. 가시기 전에 전화로 확인해 주세요.
        </AppText>
      </Section>
    );
  }
  const { people, minutes } = sampleQueue(place.key, now);
  return (
    <Section title="대기" aside={<Badge label="예시" />}>
      <AppText variant="key">
        {people === 0 ? '지금은 기다리는 사람이 없어요' : `지금 ${people}명이 기다려요`}
      </AppText>
      <AppText tone="muted">
        {people === 0 ? '바로 진료받을 수 있어요.' : `약 ${minutes}분 뒤에 들어갈 수 있어요.`}
      </AppText>
    </Section>
  );
}

function PlaceDetail({ place }: { place: Place }) {
  const router = useRouter();
  const { userId } = useSession();
  const now = useNow();
  useRefreshOnFocus(recordsKey);
  useRefreshOnFocus(homeKey);
  const hospital = place.kind === 'hospital';
  const records = useRecords(hospital ? userId : null);
  const events = useEvents(userId);
  const questions = useQuery({
    queryKey: [...homeKey, 'questions', userId, 'all'],
    enabled: hospital && userId !== null,
    queryFn: async () => (await getVisitContext(userId!)).pendingQuestions,
  });
  const { ensure, save, remove } = usePlaceMutations();

  const [sheet, setSheet] = useState<'call' | 'way' | 'reserve' | 'alert' | 'arrival' | null>(null);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);

  const { mine, hospitalId } = place;

  // 표에 새로 들어간 병원은 주소가 바뀌므로 화면을 바꿔 준다.
  const settle = (id: string) => {
    if (place.key !== `h-${id}`) router.replace(`/hospitals/h-${id}`);
  };

  const start = async () => {
    setStarting(true);
    setStartFailed(false);
    try {
      const { visitId } = await startVisitManually(await ensure(place));
      setSheet(null);
      router.push({ pathname: '/visit/[visitId]', params: { visitId } });
    } catch {
      setStartFailed(true);
    } finally {
      setStarting(false);
    }
  };

  const radiusM = mine?.alertEnabled ? mine.radiusM : null;
  const { lat, lng } = place;
  const circle = useMemo(
    () => (radiusM === null ? null : { lat, lng, radiusM }),
    [lat, lng, radiusM],
  );
  const pins = useMemo(() => [place], [place]);
  const { me } = useMyLocation();
  const meters = distanceM(me, place);
  const near = meters <= NEAR_M;
  const fit = useMemo(
    () => [...(near ? [me] : []), ...around({ lat, lng }, (radiusM ?? 100) * 1.3)],
    [near, me, lat, lng, radiusM],
  );

  const visits = (records.data?.records ?? []).filter((r) => r.hospitalId === hospitalId);
  const plans = upcoming(events.data?.events ?? [], now).filter(
    (event) => hospitalId !== null && event.hospitalId === hospitalId,
  );
  const failed = save.error ?? remove.error;
  const pending = questions.data ?? [];

  return (
    <>
      <Screen
        header={
          startFailed && sheet !== 'arrival' ? (
            <Notice
              tone="danger"
              message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요."
            />
          ) : undefined
        }
        footer={
          hospital ? (
            <Button
              label="이 병원에서 진료받기"
              icon="mic"
              loading={starting}
              onPress={() => void start()}
            />
          ) : undefined
        }
      >
        <PlaceMap
          label={`${place.name} 위치`}
          places={pins}
          selected={place.key}
          fit={fit}
          me={me}
          circle={circle}
          height={280}
        />
        <Section>
          <Row
            inset
            left={
              <ArtTile name={hospital ? 'hospital' : 'pill'} tint={hospital ? 'blue' : 'mint'} />
            }
            title={place.departments.join(', ') || (hospital ? '병원' : '약국')}
            badge={mine ? '내 병원' : undefined}
            caption={place.address || '주소를 적지 않았어요'}
          />
          <AppText>{wayText(meters)}</AppText>
          <View style={styles.buttons}>
            <Button flex label="전화" variant="secondary" onPress={() => setSheet('call')} />
            <Button flex label="길찾기" variant="secondary" onPress={() => setSheet('way')} />
            {hospital ? (
              <Button flex label="예약" variant="secondary" onPress={() => setSheet('reserve')} />
            ) : null}
          </View>
        </Section>

        {hospital ? (
          <>
            <Queue place={place} />
            {plans.length > 0 ? (
              <Section flush title="다가오는 일정" count={plans.length}>
                {plans.slice(0, SHOWN).map((event) => (
                  <Row
                    key={event.id}
                    left={<ArtTile name="calendar" tint="orange" />}
                    over={distanceText(event.day)}
                    title={[dayText(event.day), event.at && timeText(clock(event.at))]
                      .filter(Boolean)
                      .join(' ')}
                    caption={event.confirmed ? event.title : `${event.title} · 확인 안 됨`}
                    onPress={() => router.push(tabHref('/my-calendar'))}
                  />
                ))}
              </Section>
            ) : null}
            <Section flush title="여기서 받은 진료" count={visits.length}>
              {visits.slice(0, SHOWN).map((visit) => (
                <Row
                  key={visit.visitId}
                  left={<DateTile date={new Date(visit.date)} />}
                  title={visit.department || '진료'}
                  caption={visit.sentences[0]}
                  accessibilityLabel={`${formatDate(visit.date)} 진료 요약 보기`}
                  onPress={() =>
                    router.push({
                      pathname: '/records/[visitId]',
                      params: { visitId: visit.visitId },
                    })
                  }
                />
              ))}
              {records.data && visits.length === 0 ? (
                <Block>
                  <AppText tone="muted">아직 여기서 받은 진료가 없어요.</AppText>
                </Block>
              ) : null}
            </Section>
            <Section
              title="물어볼 질문"
              count={pending.length}
              aside={
                <Pill
                  variant="link"
                  label="모두 보기"
                  accessibilityLabel="물어볼 질문 모두 보기"
                  onPress={() => router.push('/questions')}
                />
              }
            >
              {pending.slice(0, SHOWN).map((question) => (
                <AppText key={question.id}>{`· ${question.text}`}</AppText>
              ))}
              {questions.data && pending.length === 0 ? (
                <AppText tone="muted">아직 담아 둔 질문이 없어요.</AppText>
              ) : null}
            </Section>

            {mine && hospitalId ? (
              <Section flush title="도착 알림">
                <Row
                  left={<ArtTile name="bell" tint="sun" />}
                  title={mine.alertEnabled ? '도착하면 알려 드려요' : '알림이 꺼져 있어요'}
                  caption={
                    mine.alertEnabled
                      ? `병원에서 ${mine.radiusM}m 안에 들어올 때`
                      : '눌러서 켤 수 있어요'
                  }
                  accessibilityHint="누르면 도착 알림 설정을 열어요"
                  onPress={() => setSheet('alert')}
                />
              </Section>
            ) : null}
            <Section title={mine ? undefined : '자주 가는 병원인가요?'}>
              {failed ? <Notice tone="danger" message={errorMessage(failed)} /> : null}
              {mine && hospitalId ? (
                <ConfirmButton
                  label="내 병원에서 지우기"
                  question="내 병원에서 지울까요? 진료 기록은 그대로 있어요."
                  confirmLabel="네, 지울게요"
                  loading={remove.isPending}
                  onConfirm={() => {
                    remove.mutate(hospitalId, {
                      // 직접 적은 병원은 목록에서 사라지므로 화면도 닫는다.
                      onSuccess: () => !place.sample && router.back(),
                    });
                  }}
                />
              ) : (
                <>
                  <AppText tone="muted">등록하면 도착했을 때 알려 드려요.</AppText>
                  <Button
                    label="내 병원으로 등록"
                    icon="plus"
                    variant="secondary"
                    loading={save.isPending}
                    onPress={() => save.mutate(place, { onSuccess: settle })}
                  />
                </>
              )}
            </Section>
          </>
        ) : null}
      </Screen>
      {sheet === 'call' ? <CallSheet place={place} onClose={() => setSheet(null)} /> : null}
      {sheet === 'way' ? <DirectionsSheet place={place} onClose={() => setSheet(null)} /> : null}
      {sheet === 'reserve' ? (
        <ReserveSheet
          place={place}
          ensure={ensure}
          onClose={() => setSheet(null)}
          onDone={(id) => {
            setSheet(null);
            settle(id);
          }}
        />
      ) : null}
      {sheet === 'alert' && mine && hospitalId ? (
        <AlertSheet
          place={place}
          hospitalId={hospitalId}
          mine={mine}
          onArrive={() => setSheet('arrival')}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'arrival' ? (
        <ArrivalSheet
          place={place}
          questionCount={pending.length}
          starting={starting}
          failed={startFailed}
          onStart={() => void start()}
          onClose={() => {
            setSheet(null);
          }}
        />
      ) : null}
    </>
  );
}

/** 병원이나 약국 하나를 자세히 본다. */
export function PlaceScreen({ placeKey }: { placeKey: string }) {
  const { place, loaded, error, refetch } = usePlace(placeKey);
  return (
    <>
      <Stack.Screen options={{ title: place?.name ?? '병원' }} />
      {place ? (
        <PlaceDetail key={place.key} place={place} />
      ) : (
        <Screen>
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
          ) : loaded ? (
            <EmptyState title="병원을 찾을 수 없어요" message="병원 탭에서 다시 골라 주세요." />
          ) : (
            <Loading />
          )}
        </Screen>
      )}
    </>
  );
}

const styles = StyleSheet.create({ buttons: { flexDirection: 'row', gap: 10 } });

import { useQuery } from '@tanstack/react-query';
import { type Href, useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getVisitContext, useSession, useWards } from '@/contracts';
import type { QuestionSource } from '@/contracts/types';
import { homeKey, useHome } from '@/features/account/home';
import { markRead, notificationsKey, useNotifications } from '@/features/notifications/api';
import { errorMessage } from '@/lib/errorMessage';
import { formatDate, today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Art,
  type ArtName,
  ArtTile,
  Button,
  colors,
  DateTile,
  ErrorState,
  Icon,
  Loading,
  Logo,
  MIN_TOUCH_HEIGHT,
  Notice,
  Pill,
  Row,
  Scene,
  Screen,
  Section,
  shadow,
  type Tint,
} from '@/ui';
import { type CalendarEvent, upcoming } from '@b/calendar/events';
import { eventsKey, useEvents } from '@b/calendar/useEvents';
import { distanceText, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';
import { DoseAlert } from '@b/medicine/DoseAlert';
import { dueSlot, nextSlot } from '@b/medicine/doses';
import { medicinesKey, useMedicines, useTakeDoses } from '@b/medicine/useMedicines';
import { useSafetyAlert } from '@b/prescriptions/useSafetyAlert';
import { openProfile, tabHref } from '@b/profile/profile';

import { ScheduleCard } from './ScheduleCard';

const SOURCE: Record<QuestionSource, string> = {
  ai: 'AI 추천',
  patient: '내가 씀',
  guardian: '가족',
};
const SHORTCUTS: { art: ArtName; tint: Tint; label: string; href: Href }[] = [
  { art: 'pill', tint: 'coral', label: '약 시간', href: '/medicines' },
  { art: 'question', tint: 'orange', label: '질문', href: '/questions' },
  { art: 'hospital', tint: 'blue', label: '병원·약국', href: '/my-hospitals' },
  { art: 'health', tint: 'mint', label: '내 건강', href: '/settings/health' },
];

const SNOOZE_MS = 10 * 60_000;
/** "10분 뒤 다시"를 누른 약 시간 → 다시 알릴 시각. 화면을 옮겨도 남아야 해서 밖에 둔다. */
const snoozed = new Map<string, number>();

function greeting(event: CalendarEvent | null): string {
  const when = event && distanceText(event.day);
  const what = event?.kind === 'test' ? '검사받는' : '병원 가는';
  if (!when) return '오늘도\n평안하세요';
  if (when === '오늘' || when === '내일') return `${when}은\n${what} 날이에요`;
  return `${what} 날까지\n${when.replace(' 뒤', '')} 남았어요`;
}

function Hero({ name, title, unread }: { name: string; title: string; unread: number }) {
  const router = useRouter();
  return (
    <View style={styles.hero}>
      <Scene />
      <View style={styles.top}>
        <View style={styles.brand}>
          <Logo size={36} />
          <AppText variant="heading" accessibilityRole="text" style={styles.word}>
            CareMate
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `알림, 새 소식 ${unread}개` : '알림'}
          onPress={() => router.push('/settings/notifications')}
          style={styles.round}
        >
          <Icon name="bell" />
          {unread > 0 ? <View style={styles.dot} /> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}님, 내 정보 열기`}
          onPress={() => router.push('/settings')}
          style={styles.round}
        >
          <Icon name="user" />
        </Pressable>
      </View>
      <AppText bold>{name}님, 안녕하세요</AppText>
      <AppText variant="title" style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

/** 지금 드실 약, 없으면 오늘 남은 다음 약 */
function MedicineCard({ now, userId }: { now: Date; userId: string | null }) {
  const router = useRouter();
  const { data } = useMedicines(userId);
  const take = useTakeDoses();
  if (!data || data.medicines.length === 0) return null;
  const due = dueSlot(data.slots, now);
  const slot = due ?? nextSlot(data.slots, now);
  const doses = slot?.doses.filter((dose) => !dose.taken) ?? [];
  return (
    <Section>
      <Row
        inset
        left={<ArtTile name="pill" tint="coral" size={56} />}
        over={slot ? `${due ? '지금 드실 약' : '다음 약'} · ${timeText(slot.time)}` : '오늘의 약'}
        title={slot ? doses.map((dose) => dose.medicine.name).join(', ') : '남은 약이 없어요'}
        caption={slot ? doses.map((dose) => dose.medicine.memo).filter(Boolean)[0] : null}
        accessibilityHint="누르면 오늘의 약 시간표를 열어요"
        onPress={() => router.push('/medicines')}
      />
      {take.isError ? <Notice tone="danger" message={errorMessage(take.error)} /> : null}
      {due ? (
        <Button
          label="먹었어요"
          variant="secondary"
          icon="check"
          loading={take.isPending}
          onPress={() => take.mutate({ doses: due.doses, taken: true })}
        />
      ) : null}
    </Section>
  );
}

export function HomeScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { userId, displayName } = useSession();
  const wards = useWards();
  const now = useNow();
  useRefreshOnFocus(homeKey);
  useRefreshOnFocus(notificationsKey);
  useRefreshOnFocus(eventsKey);
  useRefreshOnFocus(medicinesKey);
  const home = useHome(userId, wards);
  const events = useEvents(userId);
  const medicines = useMedicines(userId);
  const safety = useSafetyAlert(userId);
  const questions = useQuery({
    queryKey: [...homeKey, 'questions', userId],
    enabled: userId !== null,
    queryFn: async () => (await getVisitContext(userId!)).pendingQuestions.slice(0, 3),
  });
  const { data: notifications } = useNotifications();
  const [, redraw] = useState(0);

  const openWard = async (ward: { userId: string; displayName: string }) => {
    if (await openProfile({ id: ward.userId, name: ward.displayName }))
      router.push('/ward/my-records');
  };
  const openRecord = (visitId: string) =>
    router.push({ pathname: '/records/[visitId]', params: { visitId } });
  const unread = (notifications ?? []).filter((item) => !item.read);
  const next = events.data ? (upcoming(events.data.events, now)[0] ?? null) : null;

  const due = medicines.data ? dueSlot(medicines.data.slots, now) : null;
  const dueKey = due && `${userId} ${today(now)} ${due.time}`;
  const alerting =
    focused && !safety && due && dueKey && (snoozed.get(dueKey) ?? 0) <= now.getTime();
  const snooze = () => {
    snoozed.set(dueKey!, Date.now() + SNOOZE_MS);
    redraw((n) => n + 1);
  };

  const data = home.data;
  return (
    <Screen
      safeTop
      hero={<Hero name={displayName} title={greeting(next)} unread={unread.length} />}
    >
      {alerting ? <DoseAlert slot={due} onLater={snooze} onDone={() => undefined} /> : null}
      <ScheduleCard event={next} />
      <Section>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="병원이나 약국 찾기"
          onPress={() => router.push(tabHref('/my-hospitals'))}
          style={styles.search}
        >
          <Icon name="search" color={colors.primary} strokeWidth={2.4} />
          <AppText tone="muted">병원이나 약국 찾기</AppText>
        </Pressable>
        <View style={styles.shortcuts}>
          {SHORTCUTS.map(({ art, tint, label, href }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => router.push(tabHref(href))}
              style={styles.shortcut}
            >
              <ArtTile name={art} tint={tint} size={60} />
              <AppText variant="caption" bold numberOfLines={1}>
                {label}
              </AppText>
            </Pressable>
          ))}
        </View>
      </Section>
      <MedicineCard now={now} userId={userId} />

      {unread.length > 0 ? (
        <Section
          flush
          title="새 소식"
          count={unread.length}
          aside={
            unread.length > 3 ? (
              <Pill
                variant="link"
                label="모두 보기"
                onPress={() => router.push('/settings/notifications')}
              />
            ) : null
          }
        >
          {unread.slice(0, 3).map((item) => (
            <Row
              key={item.id}
              left={<ArtTile name="bell" tint="sun" />}
              title={item.body}
              onPress={() => {
                void markRead(item.id);
                router.push((item.path ?? '/settings/notifications') as Href);
              }}
            />
          ))}
        </Section>
      ) : null}

      {!data && home.isError ? (
        <ErrorState message={errorMessage(home.error)} onRetry={() => void home.refetch()} />
      ) : null}
      {!data && home.isPending ? <Loading /> : null}
      {data ? (
        <>
          <Section
            title="물어볼 질문"
            count={data.questionCount}
            aside={
              <Pill
                variant="link"
                label="모두 보기"
                accessibilityLabel="물어볼 질문 모두 보기"
                onPress={() => router.push('/questions')}
              />
            }
          >
            {questions.data?.map((question) => (
              <View key={question.id} style={styles.question}>
                <AppText bold>{question.text}</AppText>
                <AppText variant="caption" tone="muted">
                  {SOURCE[question.source]}
                </AppText>
              </View>
            ))}
            {data.questionCount === 0 ? (
              <AppText tone="muted">아직 담아 둔 질문이 없어요.</AppText>
            ) : null}
            <Button
              label="질문 추가"
              icon="plus"
              variant="secondary"
              onPress={() => router.push('/questions')}
            />
          </Section>
          <Section
            flush
            title="최근 진료"
            aside={
              <Pill
                variant="link"
                label="모두 보기"
                accessibilityLabel="진료 기록 모두 보기"
                onPress={() => router.push(tabHref('/my-records'))}
              />
            }
          >
            {data.latest ? (
              <Row
                left={<DateTile date={new Date(data.latest.date)} />}
                title={data.latest.hospitalName ?? '병원 이름 없음'}
                caption={data.latest.firstSentence}
                accessibilityLabel={`${formatDate(data.latest.date)} 진료 요약 다시 보기`}
                onPress={() => openRecord(data.latest!.visitId)}
              />
            ) : (
              <Row
                left={<ArtTile name="folder" tint="sun" />}
                title="아직 진료 기록이 없어요"
                caption="진료를 받으면 여기에 쌓여요"
              />
            )}
          </Section>
          {data.wards.length > 0 ? (
            <Section flush title="가족의 지난 진료">
              {data.wards.map((ward) => (
                <Row
                  key={ward.userId}
                  left={<Art name="person" size={48} />}
                  title={`${ward.displayName}님`}
                  over={
                    ward.latest
                      ? [formatDate(ward.latest.date), ward.latest.hospitalName]
                          .filter(Boolean)
                          .join(' ')
                      : null
                  }
                  caption={
                    ward.latest ? ward.latest.firstSentence : '아직 볼 수 있는 진료 기록이 없어요.'
                  }
                  accessibilityLabel={`${ward.displayName}님의 진료 기록 보기`}
                  onPress={ward.latest ? () => void openWard(ward) : undefined}
                />
              ))}
            </Section>
          ) : null}
        </>
      ) : null}
      <AppText variant="caption" tone="muted" style={styles.foot}>
        의료진의 진단과 상담을 대신하지 않습니다.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { height: 368, paddingHorizontal: 22, paddingTop: 16, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontSize: 24 },
  title: { fontSize: 32, lineHeight: 43 },
  round: {
    width: MIN_TOUCH_HEIGHT,
    height: MIN_TOUCH_HEIGHT,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,.85)',
    ...shadow.card,
  },
  dot: {
    position: 'absolute',
    top: 13,
    right: 14,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.surface,
    backgroundColor: colors.danger,
  },
  search: {
    minHeight: MIN_TOUCH_HEIGHT,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: colors.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shortcuts: { flexDirection: 'row' },
  shortcut: { flex: 1, alignItems: 'center', gap: 8 },
  question: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 20,
    borderTopLeftRadius: 6,
    backgroundColor: colors.primarySoft,
    gap: 2,
  },
  foot: { textAlign: 'center', paddingTop: 8 },
});

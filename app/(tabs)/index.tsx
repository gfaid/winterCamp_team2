import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getVisitContext, startVisitManually, useSession, useWards } from '@/contracts';
import type { QuestionSource } from '@/contracts/types';
import { type HomeData, homeKey, useHome } from '@/features/account/home';
import { markRead, notificationsKey, useNotifications } from '@/features/notifications/api';
import { errorMessage } from '@/lib/errorMessage';
import { daysUntil, formatDate } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Art,
  Button,
  colors,
  ErrorState,
  Icon,
  Loading,
  Mascot,
  type MascotPose,
  MIN_TOUCH_HEIGHT,
  Notice,
  Pill,
  radius,
  Row,
  Screen,
  Section,
  spacing,
} from '@/ui';

const SOURCE: Record<QuestionSource, string> = {
  ai: 'AI 추천',
  patient: '내가 씀',
  guardian: '가족',
};

function visitDayTitle(date: string): string {
  const days = daysUntil(date);
  if (days === 0) return '오늘은 병원 가는 날이에요';
  if (days === 1) return '내일은 병원 가는 날이에요';
  return `병원 가는 날까지 ${days}일 남았어요`;
}

/** 진료 시작 버튼이 있는 카드. 다음 진료일을 알면 함께 보여 준다. */
function Ticket({
  next,
  starting,
  onStart,
  onCheckDate,
}: {
  next: HomeData['nextVisit'];
  starting: boolean;
  onStart: () => void;
  onCheckDate: () => void;
}) {
  const unconfirmed = next !== null && !next.confirmed;
  return (
    <View style={styles.ticket}>
      <View style={styles.ticketLine}>
        {next ? (
          <>
            <Mascot pose="wave" size={132} />
            <AppText variant="title">{visitDayTitle(next.date)}</AppText>
            <AppText bold>다음 진료일 {formatDate(next.date)}</AppText>
            {unconfirmed ? <AppText>확인 안 됨. AI가 대화에서 찾은 날짜예요.</AppText> : null}
          </>
        ) : (
          <>
            <Mascot pose="wave" size={132} />
            <AppText variant="title">병원에 도착하셨나요?</AppText>
            <AppText>녹음해도 되는지 먼저 여쭤보고 시작해요.</AppText>
          </>
        )}
        <View style={styles.ticketButtons}>
          {unconfirmed ? (
            <Button flex label="날짜 확인하기" variant="secondary" onPress={onCheckDate} />
          ) : null}
          <Button flex label="진료 시작" loading={starting} onPress={onStart} />
        </View>
      </View>
    </View>
  );
}

function Shortcut({
  art,
  label,
  onPress,
}: {
  art: MascotPose;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.shortcut}
    >
      <Mascot pose={art} size={66} />
      <AppText variant="caption">{label}</AppText>
    </Pressable>
  );
}

export default function HomeTab() {
  const router = useRouter();
  const { userId, displayName } = useSession();
  const wards = useWards();
  useRefreshOnFocus(homeKey);
  useRefreshOnFocus(notificationsKey);
  const home = useHome(userId, wards);
  const questions = useQuery({
    queryKey: [...homeKey, 'questions', userId],
    enabled: userId !== null,
    queryFn: async () => (await getVisitContext(userId!)).pendingQuestions.slice(0, 3),
  });
  const { data: notifications } = useNotifications();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(false);

  const start = async () => {
    if (starting) return;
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
    <Screen
      safeTop
      header={
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${displayName}님, 설정 열기`}
            onPress={() => router.push('/settings')}
            style={styles.profile}
          >
            <Art name="person" size={38} />
            <AppText
              variant="heading"
              accessibilityRole="text"
              numberOfLines={1}
              style={styles.name}
            >
              {displayName}님
            </AppText>
            <Icon name="down" size={20} strokeWidth={2.2} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unread.length > 0 ? `알림, 새 소식 ${unread.length}개` : '알림'}
            onPress={() => router.push('/settings/notifications')}
            style={styles.bell}
          >
            <Icon name="bell" size={26} strokeWidth={1.8} />
            {unread.length > 0 ? <View style={styles.dot} /> : null}
          </Pressable>
        </View>
      }
    >
      <Section flush>
        <View style={styles.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="진료 기록에서 찾기"
            onPress={() => router.push('/my-records')}
            style={styles.search}
          >
            <Icon name="search" size={22} color={colors.textMuted} />
            <AppText tone="muted">진료 기록에서 찾기</AppText>
          </Pressable>
          {startError ? (
            <Notice
              tone="danger"
              message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요."
            />
          ) : null}
          <Ticket
            next={data?.nextVisit ?? null}
            starting={starting}
            onStart={() => void start()}
            onCheckDate={() => data?.nextVisit && openRecord(data.nextVisit.visitId)}
          />
          <View style={styles.shortcuts}>
            <Shortcut art="listen" label="진료 녹음" onPress={() => void start()} />
            <Shortcut art="question" label="질문" onPress={() => router.push('/questions')} />
            <Shortcut art="hurry" label="병원" onPress={() => router.push('/my-hospitals')} />
            <Shortcut
              art="bandage"
              label="내 건강"
              onPress={() => router.push('/settings/health')}
            />
          </View>
        </View>
      </Section>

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
            flush
            title="물어볼 질문"
            count={data.questionCount}
            aside={
              <Pill
                variant="link"
                label="전체보기"
                accessibilityLabel="물어볼 질문 전체보기"
                onPress={() => router.push('/questions')}
              />
            }
          >
            {questions.data?.map((question) => (
              <View key={question.id} style={styles.question}>
                <AppText style={styles.fill}>{question.text}</AppText>
                <AppText variant="caption" tone="muted">
                  {SOURCE[question.source]}
                </AppText>
              </View>
            ))}
            {data.questionCount === 0 ? (
              <View style={styles.question}>
                <AppText tone="muted">아직 담아 둔 질문이 없어요.</AppText>
              </View>
            ) : null}
          </Section>
          <Section flush>
            <View style={styles.last}>
              <View style={styles.fill}>
                <AppText variant="caption" tone="muted">
                  지난 진료
                </AppText>
                <AppText>
                  {data.latest
                    ? [formatDate(data.latest.date), data.latest.hospitalName]
                        .filter(Boolean)
                        .join(' ')
                    : '아직 진료 기록이 없어요.'}
                </AppText>
              </View>
              {data.latest ? (
                <Pill
                  label="다시 보기"
                  accessibilityLabel="지난 진료 요약 다시 보기"
                  onPress={() => openRecord(data.latest!.visitId)}
                />
              ) : null}
            </View>
          </Section>
          {data.wards.length > 0 ? (
            <Section flush title="가족의 지난 진료">
              {data.wards.map((ward) =>
                ward.latest ? (
                  <Row
                    key={ward.userId}
                    left={<Art name="person" size={46} />}
                    title={`${ward.displayName}님`}
                    over={[formatDate(ward.latest.date), ward.latest.hospitalName]
                      .filter(Boolean)
                      .join(' ')}
                    caption={ward.latest.firstSentence}
                    accessibilityLabel={`${ward.displayName}님의 진료 기록 보기`}
                    onPress={() =>
                      router.push({ pathname: '/records', params: { patientId: ward.userId } })
                    }
                  />
                ) : (
                  <Row
                    key={ward.userId}
                    left={<Art name="person" size={46} />}
                    title={`${ward.displayName}님`}
                    caption="아직 볼 수 있는 진료 기록이 없어요."
                  />
                ),
              )}
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profile: {
    flexShrink: 1,
    minHeight: MIN_TOUCH_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: { flexShrink: 1 },
  bell: {
    width: MIN_TOUCH_HEIGHT,
    height: MIN_TOUCH_HEIGHT,
    marginRight: -14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 13,
    right: 14,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.surface,
    backgroundColor: colors.danger,
  },
  top: { paddingHorizontal: spacing.md, paddingTop: 2, paddingBottom: spacing.md, gap: 14 },
  search: {
    minHeight: MIN_TOUCH_HEIGHT,
    marginHorizontal: spacing.xs,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ticket: { padding: 7, borderRadius: radius.xl, backgroundColor: colors.ticket },
  ticketLine: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.ticketLine,
    borderRadius: radius.lg,
    padding: 14,
    gap: 4,
  },
  ticketButtons: { marginTop: 8, flexDirection: 'row', gap: spacing.sm },
  shortcuts: { flexDirection: 'row' },
  shortcut: { flex: 1, minHeight: 74, alignItems: 'center', justifyContent: 'center', gap: 6 },
  question: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  last: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});

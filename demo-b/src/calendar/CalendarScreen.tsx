import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  Badge,
  Button,
  colors,
  ConfirmButton,
  DateTile,
  ErrorState,
  fonts,
  Icon,
  Loading,
  MIN_TOUCH_HEIGHT,
  Notice,
  Row,
  Screen,
  Section,
  Segments,
  Sheet,
} from '@/ui';
import { PersonPicker, usePerson } from '@b/family/PersonPicker';
import { clock, dayStart, dayText, distanceText, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';

import { AddEventSheet } from './AddEventSheet';
import { type CalendarEvent, KIND_TEXT, monthWeeks, moveBy, upcoming, weekOf } from './events';
import { eventsKey, useDeleteEvent, useEvents } from './useEvents';

type View_ = 'month' | 'week';
const VIEWS: { value: View_; label: string }[] = [
  { value: 'month', label: '월간' },
  { value: 'week', label: '주간' },
];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const describe = (event: CalendarEvent) =>
  [event.at && timeText(clock(event.at)), event.hospitalName].filter(Boolean).join(' · ') ||
  '시간을 정하지 않았어요';

function DayCell({
  day,
  events,
  selected,
  faded,
  onPress,
}: {
  day: string;
  events: CalendarEvent[];
  selected: boolean;
  faded: boolean;
  onPress: () => void;
}) {
  const isToday = day === today();
  const kinds = [...new Set(events.map((event) => event.kind))];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        dayText(day),
        isToday ? '오늘' : '',
        ...kinds.map((kind) => `${KIND_TEXT[kind]} 있음`),
      ]
        .filter(Boolean)
        .join(', ')}
      aria-pressed={selected}
      onPress={onPress}
      style={styles.cell}
    >
      <View style={[styles.date, isToday && styles.today, selected && styles.selected]}>
        <AppText
          bold={isToday || selected}
          tone={faded && !selected ? 'muted' : isToday && !selected ? 'primary' : 'default'}
          style={[styles.dateText, faded && !selected && styles.faded]}
        >
          {dayStart(day).getDate()}
        </AppText>
      </View>
      {kinds.map((kind) => (
        <AppText key={kind} bold style={[styles.tag, kind === 'test' && styles.testTag]}>
          {KIND_TEXT[kind]}
        </AppText>
      ))}
    </Pressable>
  );
}

function EventSheet({ event, onClose }: { event: CalendarEvent; onClose: () => void }) {
  const remove = useDeleteEvent();
  return (
    <Sheet
      title={event.title}
      onClose={onClose}
      footer={<Button flex label="닫기" variant="secondary" onPress={onClose} />}
    >
      <AppText>{dayText(event.day)}</AppText>
      <AppText>{describe(event)}</AppText>
      {remove.error ? <Notice tone="danger" message={errorMessage(remove.error)} /> : null}
      <ConfirmButton
        label="일정 지우기"
        question="이 일정을 지울까요?"
        confirmLabel="네, 지울게요"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(event.id, { onSuccess: onClose })}
      />
    </Sheet>
  );
}

export function CalendarScreen() {
  const router = useRouter();
  const now = useNow();
  useRefreshOnFocus(eventsKey);
  const person = usePerson('summary');
  const { data, error, refetch } = useEvents(person.id);
  const [view, setView] = useState<View_>('month');
  const [day, setDay] = useState(() => today());
  const [adding, setAdding] = useState(false);
  const [opened, setOpened] = useState<CalendarEvent | null>(null);

  if (!data || !person.id) {
    return error ? (
      <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
    ) : (
      <Loading />
    );
  }
  const weeks = view === 'month' ? monthWeeks(day) : [weekOf(day)];
  const onDay = (value: string) => data.events.filter((event) => event.day === value);
  const next = upcoming(data.events, now);
  const date = dayStart(day);
  // 직접 넣은 일정은 지울 수 있고, 진료에서 온 것은 그 진료 기록으로 간다.
  const open = (event: CalendarEvent) =>
    event.visitId
      ? router.push({ pathname: '/records/[visitId]', params: { visitId: event.visitId } })
      : setOpened(event);

  return (
    <Screen>
      {adding ? (
        <AddEventSheet
          patientId={person.id}
          day={day}
          hospitals={data.hospitals}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {opened ? <EventSheet event={opened} onClose={() => setOpened(null)} /> : null}
      <PersonPicker label="누구의 일정인가요?" person={person} />
      <Section>
        <View style={styles.month}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={view === 'month' ? '지난달' : '지난주'}
            onPress={() => setDay(moveBy(day, view, -1))}
            style={styles.arrow}
          >
            <Icon name="back" />
          </Pressable>
          <AppText variant="heading" style={styles.monthText} accessibilityLiveRegion="polite">
            {date.getFullYear()}년 {date.getMonth() + 1}월
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={view === 'month' ? '다음 달' : '다음 주'}
            onPress={() => setDay(moveBy(day, view, 1))}
            style={styles.arrow}
          >
            <Icon name="right" />
          </Pressable>
        </View>
        <Segments label="달력 보기" options={VIEWS} value={view} onChange={setView} />
        <View style={styles.grid}>
          <View style={styles.week} aria-hidden>
            {WEEKDAYS.map((name) => (
              <AppText key={name} variant="caption" tone="muted" style={styles.weekday}>
                {name}
              </AppText>
            ))}
          </View>
          {weeks.map((week) => (
            <View key={week[0]} style={styles.week}>
              {week.map((value) => (
                <DayCell
                  key={value}
                  day={value}
                  events={onDay(value)}
                  selected={value === day}
                  faded={view === 'month' && value.slice(0, 7) !== day.slice(0, 7)}
                  onPress={() => setDay(value)}
                />
              ))}
            </View>
          ))}
        </View>
      </Section>

      <Section title={dayText(day)} aside={day === today() ? <Badge label="오늘" /> : null}>
        {onDay(day).length === 0 ? <AppText tone="muted">일정이 없어요.</AppText> : null}
        {onDay(day).map((event) => (
          <Row
            key={event.id}
            inset
            left={
              <ArtTile
                name={event.kind === 'test' ? 'clipboard' : 'stethoscope'}
                tint={event.kind === 'test' ? 'coral' : 'orange'}
              />
            }
            title={event.title}
            badge={event.confirmed ? undefined : '확인 안 됨'}
            caption={describe(event)}
            onPress={() => open(event)}
          />
        ))}
        <Button label="일정 추가" icon="plus" onPress={() => setAdding(true)} />
      </Section>

      <Section flush title="다가오는 일정" count={next.length}>
        {next.length === 0 ? (
          <Row title="다가오는 일정이 없어요" caption="진료나 검사 날짜를 넣어 보세요" />
        ) : null}
        {next.slice(0, 5).map((event) => (
          <Row
            key={event.id}
            left={<DateTile date={dayStart(event.day)} />}
            title={event.title}
            badge={event.confirmed ? distanceText(event.day) : '확인 안 됨'}
            caption={describe(event)}
            onPress={() => open(event)}
          />
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  month: { flexDirection: 'row', alignItems: 'center', marginVertical: -6 },
  monthText: { flex: 1, textAlign: 'center' },
  arrow: {
    width: MIN_TOUCH_HEIGHT,
    height: MIN_TOUCH_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { marginHorizontal: -10 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, minHeight: 62, alignItems: 'center', paddingTop: 2, gap: 1 },
  date: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: { lineHeight: 24 },
  faded: { opacity: 0.65 },
  today: { borderColor: colors.primary },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  tag: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 6,
    borderRadius: 7,
    color: colors.accent,
    backgroundColor: colors.selected,
    overflow: 'hidden',
  },
  testTag: { color: '#96302A', backgroundColor: '#FFE0DA' },
});

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { coursesKey, useCourses } from '@/features/medicines/api';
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
import { usePerson } from '@b/family/usePerson';
import { clock, dayStart, dayText, distanceText, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';
import { medicineHint, medicineHref } from '@b/medicine/links';
import { otherMedicines } from '@b/medicine/otherMedicines';
import { medicinesKey, useMedicineHistory } from '@b/medicine/useMedicines';
import { prescriptionsKey } from '@b/prescriptions/keys';
import { usePrescriptions } from '@b/prescriptions/usePrescriptions';

import { AddEventSheet } from './AddEventSheet';
import { type CalendarEvent, KIND_TEXT, monthWeeks, moveBy, upcoming, weekOf } from './events';
import { dayMark, type DayMedicine, medicinesOn } from './medicineDays';
import { eventsKey, useDeleteEvent, useEvents } from './useEvents';

type View_ = 'month' | 'week';
const VIEWS: { value: View_; label: string }[] = [
  { value: 'month', label: '월간' },
  { value: 'week', label: '주간' },
];
const MARKS = {
  some: { text: '약', label: '약 있음' },
  done: { text: '약 ✓', label: '약 모두 먹음' },
  check: { text: '약 ⚠', label: '함께 먹으면 안 되는 약이 겹치는 날' },
};
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const describe = (event: CalendarEvent) =>
  [event.at && timeText(clock(event.at)), event.hospitalName].filter(Boolean).join(' · ') ||
  '시간을 정하지 않았어요';

function DayCell({
  day,
  events,
  medicines,
  selected,
  faded,
  onPress,
}: {
  day: string;
  events: CalendarEvent[];
  medicines: DayMedicine[];
  selected: boolean;
  faded: boolean;
  onPress: () => void;
}) {
  const isToday = day === today();
  const kinds = [...new Set(events.map((event) => event.kind))];
  const mark = dayMark(medicines);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        dayText(day),
        isToday ? '오늘' : '',
        ...kinds.map((kind) => `${KIND_TEXT[kind]} 있음`),
        mark === 'none' ? '' : MARKS[mark].label,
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
      {mark === 'none' ? null : (
        <AppText
          bold
          tone={mark === 'check' ? 'warning' : 'default'}
          style={[styles.tag, mark === 'check' ? styles.checkTag : styles.medicineTag]}
        >
          {MARKS[mark].text}
        </AppText>
      )}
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
  useRefreshOnFocus(medicinesKey);
  useRefreshOnFocus(prescriptionsKey);
  const person = usePerson();
  useRefreshOnFocus(coursesKey(person.id));
  const courses = useCourses(person.id);
  const { data, error, refetch } = useEvents(person.id);
  const history = useMedicineHistory(person.id);
  const prescriptions = usePrescriptions(person.id);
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
  const others = prescriptions.data ? otherMedicines(prescriptions.data) : [];
  const medicinesOf = (value: string) =>
    history.data && prescriptions.data && courses.data
      ? medicinesOn(
          value,
          today(now),
          history.data,
          prescriptions.data.visits,
          courses.data,
          others,
        )
      : [];
  const medicines = medicinesOf(day);
  const medicineError = history.error ?? prescriptions.error ?? courses.error;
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
                  medicines={medicinesOf(value)}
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
        {medicineError ? <Notice tone="danger" message={errorMessage(medicineError)} /> : null}
        {onDay(day).length + medicines.length === 0 ? (
          <AppText tone="muted">일정이 없어요.</AppText>
        ) : null}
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
        {medicines.map((medicine) => (
          <Row
            key={medicine.key}
            inset
            left={<ArtTile name="pill" tint="mint" />}
            title={medicine.name}
            badge={medicine.mark ?? (medicine.confirmed ? undefined : '확인 안 됨')}
            caption={medicine.caption}
            accessibilityHint={medicineHint(medicine)}
            onPress={() => router.push(medicineHref(medicine))}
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
  checkTag: { color: colors.warningText, backgroundColor: colors.warningSoft },
  medicineTag: { color: '#1F5C41', backgroundColor: '#DDF1E4' },
  testTag: { color: '#96302A', backgroundColor: '#FFE0DA' },
});

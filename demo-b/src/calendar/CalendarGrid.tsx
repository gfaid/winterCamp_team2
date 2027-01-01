// 월간, 주간 달력. 데모B와 약 관리 앱이 함께 쓴다. 날마다 일정과 약이 있는지 보인다.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { today } from '@/lib/format';
import {
  AppText,
  ArtTile,
  colors,
  fonts,
  Icon,
  MIN_TOUCH_HEIGHT,
  Row,
  Section,
  Segments,
} from '@/ui';
import { dayStart, dayText } from '@b/lib/time';
import { medicineHint, medicineHref } from '@b/medicine/links';

import { type CalendarEvent, KIND_TEXT, monthWeeks, moveBy, weekOf } from './events';
import { dayMark, type DayMedicine } from './medicineDays';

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

type Props = {
  /** 고른 날 */
  day: string;
  onDay: (day: string) => void;
  eventsOf?: (day: string) => CalendarEvent[];
  medicinesOf: (day: string) => DayMedicine[];
};

export function CalendarGrid({ day, onDay, eventsOf = () => [], medicinesOf }: Props) {
  const [view, setView] = useState<View_>('month');
  const weeks = view === 'month' ? monthWeeks(day) : [weekOf(day)];
  const date = dayStart(day);
  return (
    <Section>
      <View style={styles.month}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={view === 'month' ? '지난달' : '지난주'}
          onPress={() => onDay(moveBy(day, view, -1))}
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
          onPress={() => onDay(moveBy(day, view, 1))}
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
                events={eventsOf(value)}
                medicines={medicinesOf(value)}
                selected={value === day}
                faded={view === 'month' && value.slice(0, 7) !== day.slice(0, 7)}
                onPress={() => onDay(value)}
              />
            ))}
          </View>
        ))}
      </View>
    </Section>
  );
}

/** 고른 날의 약. 누르면 약 정보를 연다. */
export function MedicineRows({ medicines }: { medicines: DayMedicine[] }) {
  const router = useRouter();
  return medicines.map((medicine) => (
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
  ));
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

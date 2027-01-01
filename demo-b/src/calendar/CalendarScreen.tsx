import { useRouter } from 'expo-router';
import { useState } from 'react';

import { coursesKey, useCourses } from '@/features/medicines/api';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  Badge,
  Button,
  ConfirmButton,
  DateTile,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
  Sheet,
} from '@/ui';
import { usePerson } from '@b/family/usePerson';
import { clock, dayStart, dayText, distanceText, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';
import { otherMedicines } from '@b/medicine/otherMedicines';
import { medicinesKey, useMedicineHistory } from '@b/medicine/useMedicines';
import { prescriptionsKey } from '@b/prescriptions/keys';
import { usePrescriptions } from '@b/prescriptions/usePrescriptions';

import { AddEventSheet } from './AddEventSheet';
import { CalendarGrid, MedicineRows } from './CalendarGrid';
import { type CalendarEvent, upcoming } from './events';
import { medicinesOn } from './medicineDays';
import { eventsKey, useDeleteEvent, useEvents } from './useEvents';

const describe = (event: CalendarEvent) =>
  [event.at && timeText(clock(event.at)), event.hospitalName].filter(Boolean).join(' · ') ||
  '시간을 정하지 않았어요';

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
      <CalendarGrid day={day} onDay={setDay} eventsOf={onDay} medicinesOf={medicinesOf} />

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
        <MedicineRows medicines={medicines} />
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

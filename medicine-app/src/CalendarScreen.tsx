import { useState } from 'react';

import { useSession } from '@/contracts';
import { coursesKey, useCourses } from '@/features/medicines/api';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Badge, ErrorState, Loading, Screen, Section } from '@/ui';
import { CalendarGrid, MedicineRows } from '@b/calendar/CalendarGrid';
import { medicinesOn } from '@b/calendar/medicineDays';
import { dayText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';
import { medicinesKey, useMedicineHistory } from '@b/medicine/useMedicines';

/** 날마다 먹는 약만 보이는 달력 */
export function CalendarScreen() {
  const now = useNow();
  const { userId } = useSession();
  useRefreshOnFocus(medicinesKey);
  useRefreshOnFocus(coursesKey(userId));
  const history = useMedicineHistory(userId);
  const courses = useCourses(userId);
  const [day, setDay] = useState(() => today());

  if (!history.data || !courses.data) {
    const error = history.error ?? courses.error;
    const retry = () => void Promise.all([history.refetch(), courses.refetch()]);
    return error ? <ErrorState message={errorMessage(error)} onRetry={retry} /> : <Loading />;
  }
  const medicinesOf = (value: string) =>
    medicinesOn(value, today(now), history.data, [], courses.data);
  const medicines = medicinesOf(day);
  return (
    <Screen>
      <CalendarGrid day={day} onDay={setDay} medicinesOf={medicinesOf} />
      <Section title={dayText(day)} aside={day === today(now) ? <Badge label="오늘" /> : null}>
        {medicines.length === 0 ? <AppText tone="muted">먹는 약이 없어요.</AppText> : null}
        <MedicineRows medicines={medicines} />
      </Section>
    </Screen>
  );
}

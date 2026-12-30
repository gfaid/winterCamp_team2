import { useState } from 'react';

import { useSession } from '@/contracts';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { AppText, Button, Chips, Notice, Sheet } from '@/ui';
import { useAddEvent } from '@b/calendar/useEvents';
import { addDays, dayStart, dayText, distanceText, timeText } from '@b/lib/time';

import type { Place } from './places';

const DAYS = 14;
const TIMES = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

/** 날짜와 시간을 골라 내 일정에 적는다. 병원 예약과는 이어져 있지 않다. */
export function ReserveSheet({
  place,
  ensure,
  onDone,
  onClose,
}: {
  place: Place;
  /** 아직 표에 없는 병원이면 넣고 id를 돌려준다. */
  ensure: (place: Place) => Promise<string>;
  onDone: (hospitalId: string) => void;
  onClose: () => void;
}) {
  const { userId } = useSession();
  const add = useAddEvent(userId);
  const [days] = useState(() => Array.from({ length: DAYS }, (_, i) => addDays(today(), i + 1)));
  const [day, setDay] = useState(days[0]!);
  const [time, setTime] = useState('10:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const hospitalId = await ensure(place);
      const at = dayStart(day);
      at.setHours(Number(time.slice(0, 2)));
      const department = place.departments[0];
      const title = department && department !== '종합병원' ? `${department} 진료` : '진료';
      await add.mutateAsync({ kind: 'visit', title, hospitalId, at });
      onDone(hospitalId);
    } catch (reason) {
      setError(reason);
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="언제 방문할까요?"
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button flex label="예약" loading={busy} onPress={() => void save()} />
        </>
      }
    >
      <Notice
        message={
          place.sample
            ? '연습용이에요. 실제 병원에 예약되지 않고 내 일정에만 적어요.'
            : '내 일정에만 적어요. 병원에는 전화로 따로 예약해 주세요.'
        }
      />
      <AppText bold>날짜</AppText>
      <Chips
        label="날짜"
        options={days.map((value) => ({
          value,
          label: value === days[0] ? `내일 ${dayText(value)}` : dayText(value),
        }))}
        value={day}
        onChange={setDay}
      />
      <AppText bold>시간</AppText>
      <Chips
        label="시간"
        options={TIMES.map((value) => ({ value, label: timeText(value) }))}
        value={time}
        onChange={setTime}
      />
      <AppText variant="heading" tone="primary" accessibilityLiveRegion="polite">
        {`${dayText(day)} ${timeText(time)} (${distanceText(day)})`}
      </AppText>
      {error ? <Notice tone="danger" message={errorMessage(error)} /> : null}
    </Sheet>
  );
}

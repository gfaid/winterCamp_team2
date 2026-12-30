import { useState } from 'react';

import { errorMessage } from '@/lib/errorMessage';
import { Button, ChoiceGroup, Field, Notice, Segments, Sheet } from '@/ui';
import { dayStart, dayText } from '@b/lib/time';
import { parseTime } from '@b/medicine/doses';

import { useAddEvent } from './useEvents';

const KINDS = [
  { value: 'visit' as const, label: '진료' },
  { value: 'test' as const, label: '검사' },
];
const NONE = 'none';

export function AddEventSheet({
  patientId,
  day,
  hospitals,
  onClose,
}: {
  patientId: string;
  day: string;
  hospitals: { id: string; name: string }[];
  onClose: () => void;
}) {
  const add = useAddEvent(patientId);
  const [kind, setKind] = useState<'visit' | 'test'>('visit');
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [hospitalId, setHospitalId] = useState(hospitals[0]?.id ?? NONE);
  const parsed = parseTime(time);

  const save = () => {
    if (!parsed) return;
    const at = dayStart(day);
    const [hour = 0, minute = 0] = parsed.split(':').map(Number);
    at.setHours(hour, minute);
    add.mutate(
      {
        kind,
        title: title.trim() || (kind === 'visit' ? '진료' : '검사'),
        hospitalId: hospitalId === NONE ? null : hospitalId,
        at,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Sheet
      title={`${dayText(day)} 일정 추가`}
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button flex label="추가" disabled={!parsed} loading={add.isPending} onPress={save} />
        </>
      }
    >
      <Segments label="일정 종류" options={KINDS} value={kind} onChange={setKind} />
      <Field
        label="내용"
        placeholder={kind === 'visit' ? '예: 내과 진료' : '예: 피검사'}
        value={title}
        maxLength={40}
        onChangeText={setTitle}
      />
      <Field
        label="시간"
        placeholder="예: 오후 3시"
        value={time}
        onChangeText={setTime}
        error={time.trim() && !parsed ? '오후 3시 30분처럼 적어 주세요.' : null}
      />
      <ChoiceGroup
        label="병원"
        options={[
          ...hospitals.map((hospital) => ({ value: hospital.id, label: hospital.name })),
          { value: NONE, label: '정하지 않음' },
        ]}
        value={hospitalId}
        onChange={setHospitalId}
      />
      {add.error ? <Notice tone="danger" message={errorMessage(add.error)} /> : null}
    </Sheet>
  );
}

// 하루 약 시간표를 만드는 순수 함수

export type Medicine = {
  id: string;
  name: string;
  memo: string;
  times: string[];
  remind: boolean;
  /** 약 일정에서 고른 약 */
  course_id?: string | null;
  /** 먹는 마지막 날. 없으면 계속 먹는 약 */
  ends_on?: string | null;
};
export type Intake = { medicineId: string; time: string };
export type Dose = { medicine: Medicine; time: string; taken: boolean };
export type Slot = { time: string; doses: Dose[] };

/** 약 시간이 지난 뒤 이만큼까지만 "드실 시간"이라고 알린다. 더 늦으면 재촉하지 않는다. */
const DUE_MINUTES = 120;

const minutesOf = (time: string) => {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return hour * 60 + minute;
};

export function buildSlots(medicines: Medicine[], intakes: Intake[]): Slot[] {
  const slots = new Map<string, Dose[]>();
  for (const medicine of medicines) {
    for (const time of medicine.times) {
      const taken = intakes.some((i) => i.medicineId === medicine.id && i.time === time);
      slots.set(time, [...(slots.get(time) ?? []), { medicine, time, taken }]);
    }
  }
  return [...slots]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, doses]) => ({ time, doses }));
}

/** 지금 드실 시간인데 아직 표시하지 않은 약. 알림을 끈 약은 뺀다. */
export function dueSlot(slots: Slot[], now: Date): Slot | null {
  const minute = now.getHours() * 60 + now.getMinutes();
  const due = slots
    .map((slot) => ({
      ...slot,
      doses: slot.doses.filter((dose) => !dose.taken && dose.medicine.remind),
    }))
    .filter((slot) => {
      const late = minute - minutesOf(slot.time);
      return slot.doses.length > 0 && late >= 0 && late <= DUE_MINUTES;
    });
  return due.at(-1) ?? null;
}

/** 오늘 남은 다음 약 */
export function nextSlot(slots: Slot[], now: Date): Slot | null {
  const minute = now.getHours() * 60 + now.getMinutes();
  return (
    slots.find((slot) => minutesOf(slot.time) > minute && slot.doses.some((dose) => !dose.taken)) ??
    null
  );
}

/** 직접 적은 시각을 '08:00'으로 맞춘다. 읽을 수 없으면 null */
export function parseTime(text: string): string | null {
  const [, half, hourText, minuteText] =
    /^\s*(오전|오후)?\s*(\d{1,2})\s*(?:시|:)?\s*(\d{1,2})?\s*분?\s*$/.exec(text) ?? [];
  if (!hourText) return null;
  let hour = Number(hourText);
  const minute = Number(minuteText ?? 0);
  if (half === '오후' && hour < 12) hour += 12;
  if (half === '오전' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

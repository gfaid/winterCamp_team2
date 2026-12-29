import { buildSlots, dueSlot, type Medicine, nextSlot, parseTime } from '@b/medicine/doses';

const medicine = (id: string, times: string[], remind = true): Medicine => ({
  id,
  name: id,
  memo: '',
  times,
  remind,
});
const at = (hour: number, minute = 0) => new Date(2026, 11, 29, hour, minute);

describe('약 시간표', () => {
  it('시간 순서로 모으고 먹은 것을 표시한다', () => {
    const slots = buildSlots(
      [medicine('a', ['21:00', '08:00']), medicine('b', ['08:00'])],
      [{ medicineId: 'a', time: '08:00' }],
    );
    expect(slots.map((s) => s.time)).toEqual(['08:00', '21:00']);
    expect(slots[0]!.doses.map((d) => d.taken)).toEqual([true, false]);
  });

  it('시간이 됐고 아직 표시하지 않은 약만 알린다', () => {
    const slots = buildSlots([medicine('a', ['08:00']), medicine('quiet', ['08:00'], false)], []);
    expect(dueSlot(slots, at(7, 59))).toBeNull();
    expect(dueSlot(slots, at(8))?.doses.map((d) => d.medicine.id)).toEqual(['a']);
    // 많이 늦었으면 먹으라고 재촉하지 않는다.
    expect(dueSlot(slots, at(10, 1))).toBeNull();
  });

  it('오늘 남은 다음 약을 찾는다', () => {
    const slots = buildSlots([medicine('a', ['08:00', '21:00'])], []);
    expect(nextSlot(slots, at(9))?.time).toBe('21:00');
    expect(nextSlot(slots, at(22))).toBeNull();
  });
});

describe('시간 읽기', () => {
  it.each([
    ['오후 3시', '15:00'],
    ['오후 3시 30분', '15:30'],
    ['오전 12시', '00:00'],
    ['오후 12시', '12:00'],
    ['8:05', '08:05'],
    ['14시', '14:00'],
  ])('%s → %s', (text, time) => expect(parseTime(text)).toBe(time));

  it.each(['', '저녁', '25시', '8시 70분', '오후 3시 반'])('%s은 읽지 않는다', (text) =>
    expect(parseTime(text)).toBeNull(),
  );
});

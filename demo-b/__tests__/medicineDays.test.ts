import type { Course, Existing } from '@/features/medicines/course';
import { dayMark, type MedicineHistory, medicinesOn } from '@b/calendar/medicineDays';
import { prescribed } from '@b/prescriptions/safety';
import type { PrescribedVisit } from '@b/prescriptions/usePrescriptions';

const TODAY = '2026-12-30';
const history: MedicineHistory = {
  schedule: [
    { id: 'm1', name: '암로디핀 5mg', times: ['08:00'], from: '2026-12-20' },
    { id: 'm2', name: '유산균', times: ['08:00', '21:00'], from: '2026-12-29' },
  ],
  intakes: [
    { medicineId: 'm1', day: '2026-12-28', time: '07:30' },
    { medicineId: 'm1', day: '2026-12-29', time: '08:00' },
    { medicineId: 'm2', day: '2026-12-29', time: '08:00' },
    { medicineId: 'm1', day: TODAY, time: '08:00' },
  ],
};
const visit = (name: string, day: string, days: number | null): PrescribedVisit => ({
  visitId: 'v1',
  day,
  hospitalName: '가온내과',
  department: '내과',
  prescriptions: [
    {
      item: prescribed({
        id: `p-${name}`,
        name,
        dosage: '한 알',
        confirmed: true,
        days,
        visitId: 'v1',
        hospitalId: 'h1',
        hospitalName: '가온내과',
        day,
      }),
      instruction: '',
      days,
      scheduled: false,
      takenDays: 0,
    },
  ],
});
const on = (day: string, visits: PrescribedVisit[] = []) =>
  medicinesOn(day, TODAY, history, visits);

describe('달력의 약', () => {
  it('시간표에 넣은 날부터 보이고, 먹은 표시를 알려 준다', () => {
    expect(on('2026-12-19')).toEqual([]);
    // 그 뒤에 약 시간을 고쳤어도 먹은 날은 먹은 날이다.
    expect(on('2026-12-28')).toMatchObject([{ caption: '먹음', taken: true }]);
    expect(on('2026-12-27')).toMatchObject([{ caption: '먹었다는 표시가 없음', taken: false }]);
    expect(on('2026-12-29').map((m) => m.caption)).toEqual(['먹음', '2번 중 1번 먹음']);
    expect(on(TODAY).map((m) => m.caption)).toEqual([
      '오전 8시 · 먹음',
      '오전 8시, 오후 9시 · 아직 표시하지 않음',
    ]);
    expect(on('2026-12-31')[0]).toMatchObject({ caption: '오전 8시', taken: null });
  });

  it('처방은 며칠 치인지에 따라 보인다', () => {
    const five = [visit('록소프로펜 60mg', '2026-12-10', 5)];
    expect(on('2026-12-09', five)).toEqual([]);
    expect(on('2026-12-14', five)[0]?.caption).toBe('12월 10일 가온내과\n5일 치 중 5일째');
    expect(on('2026-12-15', five)).toEqual([]);
    const unknown = [visit('록소프로펜 60mg', '2026-12-10', null)];
    expect(on('2026-12-10', unknown)).toHaveLength(1);
    expect(on('2026-12-11', unknown)).toEqual([]);
  });

  it('시간표에도 있는 처방은 한 번만 보인다', () => {
    const same = [visit('암로디핀 5mg', '2026-12-16', 30)];
    expect(on('2026-12-28', same).map((m) => m.key)).toEqual(['m1']);
    expect(on('2026-12-19', [visit('암로디핀 5mg', '2026-12-16', 30)])).toHaveLength(1);
  });

  it('시간표의 약을 모두 먹은 날만 먹음으로 표시한다', () => {
    expect(
      ['2026-12-19', '2026-12-28', '2026-12-29', '2026-12-31'].map((d) => dayMark(on(d))),
    ).toEqual(['none', 'done', 'some', 'some']);
  });
});

describe('함께 먹으면 안 되는 약의 경고', () => {
  const bag = (id: string, from: string, days: number, extra: Partial<Course> = {}): Course => ({
    id,
    name: id,
    ingredient: '',
    dispensedOn: from,
    days,
    status: 'registered',
    unrecognized: false,
    warning: '',
    ...extra,
  });
  const danger = { status: 'needs_check', warning: '기존: 이유' } as const;
  const empty: MedicineHistory = { schedule: [], intakes: [] };
  const marks = (courses: Course[], others: Existing[] = []) =>
    ['01', '04', '05', '07', '08', '09', '10'].map((d) =>
      dayMark(medicinesOn(`2027-01-${d}`, '2027-01-05', empty, [], courses, others)),
    );
  const old = bag('기존', '2027-01-01', 7);
  const added = bag('새약', '2027-01-05', 5, danger);

  it('둘 다 먹는 날에만 붙는다', () => {
    const expected = ['some', 'some', 'check', 'check', 'some', 'some', 'none'];
    expect(marks([old, added])).toEqual(expected);
    // 약 시간이나 처방에 적힌 약과 겹쳐도 같다.
    expect(marks([added], [old])).toEqual(['none', 'none', ...expected.slice(2)]);
  });

  it('겹치는 날을 알 수 없으면 먹는 날 모두에 붙고, 확인하면 사라진다', () => {
    expect(marks([added])).toEqual(['none', 'none', 'check', 'check', 'check', 'check', 'none']);
    expect(marks([old, { ...added, status: 'confirmed' }])).not.toContain('check');
  });

  it('미인식인 약만 있으면 달력 칸에는 붙지 않고 이름 옆에 미인식으로 보인다', () => {
    const unknown = bag('모르는약', '2027-01-05', 1, { status: 'unchecked', unrecognized: true });
    const [medicine] = medicinesOn('2027-01-05', '2027-01-05', empty, [], [unknown]);
    expect(medicine?.mark).toBe('미인식');
    expect(dayMark([medicine!])).toBe('some');
  });
});

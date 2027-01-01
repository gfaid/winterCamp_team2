import type { Course } from '@/features/medicines/course';
import { dayMark, medicinesOn } from '@b/calendar/medicineDays';
import { nowTaking } from '@b/medicine/nowTaking';
import { prescribed } from '@b/prescriptions/safety';
import type { PrescribedVisit } from '@b/prescriptions/usePrescriptions';

const TODAY = '2026-12-30';
const course = (name: string, extra: Partial<Course> = {}): Course => ({
  id: name,
  name,
  ingredient: '',
  dispensedOn: TODAY,
  days: 5,
  status: 'registered',
  unrecognized: false,
  warning: '',
  ...extra,
});
const planned = (name: string) => ({
  id: `m-${name}`,
  name,
  times: ['08:00'],
  from: '2026-12-01',
});
const visit = (name: string, days: number | null): PrescribedVisit => ({
  visitId: 'v1',
  day: '2026-12-28',
  hospitalName: '가온내과',
  department: '',
  prescriptions: [
    {
      item: prescribed({
        id: `p-${name}`,
        name,
        dosage: '',
        confirmed: true,
        days,
        visitId: 'v1',
        hospitalId: null,
        hospitalName: '가온내과',
        day: '2026-12-28',
      }),
      instruction: '',
      days,
      scheduled: false,
      takenDays: 0,
    },
  ],
});

test('세 곳의 약을 모으고 성분이 같으면 한 줄로 합친다', () => {
  const [one, ...rest] = nowTaking(
    TODAY,
    [planned('암로디핀 5mg')],
    [course('암로디핀정')],
    [visit('암로디핀 5mg', 30)],
  );
  expect(rest).toEqual([]);
  expect(one).toMatchObject({
    name: '암로디핀정',
    lines: [
      '약봉투 · 1월 3일까지',
      '암로디핀 5mg: 약 시간 · 오전 8시',
      '암로디핀 5mg: 가온내과 처방 · 1월 26일까지',
    ],
  });
});

test('성분이 일부만 같은 약은 합치지 않는다', () => {
  const names = ['암로디핀 5mg', '암로디핀 로사르탄 복합정'];
  expect(nowTaking(TODAY, names.map(planned), [], [])).toHaveLength(2);
});

test('먹는 기간이 지났거나 시작하지 않은 약은 뺀다', () => {
  const courses = [
    course('심바스타틴정', { dispensedOn: '2026-12-01' }),
    course('암로디핀정', { dispensedOn: '2026-12-31' }),
    course('예시약', { dispensedOn: '2026-12-26' }), // 오늘이 마지막 날
  ];
  expect(nowTaking(TODAY, [], courses, []).map(({ name }) => name)).toEqual(['예시약']);
});

test('확인이 필요한 약은 맨 위에 오고, 합쳐져도 표시가 남는다', () => {
  const warned = course('클래리트로마이신정', { status: 'needs_check' });
  const list = nowTaking(
    TODAY,
    [planned('유산균'), planned('클래리트로마이신')],
    [course('암로디핀정'), course('클래리트로마이신 500mg'), warned],
    [],
  );
  expect(list[0]).toMatchObject({ mark: '⚠ 확인 필요', courseId: warned.id });
  expect(list).toHaveLength(3);
});

test('며칠 치인지 모르는 처방은 따로 표시한다', () => {
  expect(nowTaking(TODAY, [], [], [visit('록소프로펜', null)])).toMatchObject([{ unsure: true }]);
  expect(nowTaking(TODAY, [planned('록소프로펜')], [], [visit('록소프로펜', null)])).toMatchObject([
    { unsure: false },
  ]);
});

test('달력에 약봉투의 약이 먹는 날만 나오고, 확인하면 표시가 사라진다', () => {
  const on = (day: string, status: Course['status']) =>
    medicinesOn(day, TODAY, { schedule: [], intakes: [] }, [], [course('가상약', { status })]);
  expect(on('2026-12-29', 'needs_check')).toEqual([]);
  expect(on('2027-01-04', 'needs_check')).toEqual([]);
  expect(on('2027-01-03', 'needs_check')).toMatchObject([
    {
      caption: '약봉투 · 5일 치 중 5일째',
      mark: '⚠ 확인 필요',
      courseId: '가상약',
    },
  ]);
  expect(dayMark(on(TODAY, 'needs_check'))).toBe('check');
  expect(dayMark(on(TODAY, 'confirmed'))).toBe('some');
});

test('약 일정에서 골라 시간을 정한 약은 먹는 기간에만 한 줄로 나온다', () => {
  // 이름만으로는 같은 약인지 모르는 약도 합친다.
  const bag = course('예시상품', { ingredient: '암로디핀', status: 'needs_check' });
  const timed = { ...planned('예시상품'), from: TODAY, to: '2027-01-03', courseId: bag.id };
  expect(nowTaking(TODAY, [timed], [bag], [])).toMatchObject([
    { lines: ['약봉투 · 1월 3일까지', '약 시간 · 오전 8시'], mark: '⚠ 확인 필요' },
  ]);
  expect(nowTaking('2027-01-04', [timed], [bag], [])).toEqual([]);

  const on = (day: string) =>
    medicinesOn(day, TODAY, { schedule: [timed], intakes: [] }, [], [bag]);
  expect(on('2027-01-03')).toMatchObject([
    { caption: '오전 8시\n약봉투 · 5일 치 중 5일째', danger: true, courseId: bag.id },
  ]);
  expect(on('2027-01-04')).toEqual([]);
});

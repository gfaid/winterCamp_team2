import { checkBag } from '@/features/medicines/checkBag';
import type { CourseInput } from '@/features/medicines/course';
import { otherMedicines } from '@b/medicine/otherMedicines';
import { prescribed, scheduled } from '@b/prescriptions/safety';
import type { PrescribedVisit } from '@b/prescriptions/usePrescriptions';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const NEW: CourseInput = {
  name: '클래리트로마이신정',
  ingredient: '',
  dispensedOn: '2026-12-20',
  days: 5,
};
const visit = (day: string, days: number | null): PrescribedVisit => ({
  visitId: 'v1',
  day,
  hospitalName: '가온내과',
  department: '',
  prescriptions: [
    {
      item: prescribed({
        id: 'p1',
        name: '심바스타틴 20mg',
        dosage: '',
        confirmed: true,
        days,
        visitId: 'v1',
        hospitalId: null,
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
const timetable = (name: string, since: string) => scheduled({ id: name, name, since });
async function check(data: Parameters<typeof otherMedicines>[0]) {
  const result = await checkBag([NEW], otherMedicines(data), true);
  if (result.kind !== 'checked') throw new Error('missing');
  return result.results[0]!;
}

test('처방의 약은 기간이 하루라도 겹칠 때만 성분을 비교한다', async () => {
  const touching = await check({ schedule: [], visits: [visit('2026-12-14', 7)] }); // 20일까지
  expect(touching.course.status).toBe('needs_check');
  expect(touching.together).toMatchObject([{ place: '가온내과 처방' }]);
  const ended = await check({ schedule: [], visits: [visit('2026-12-13', 7)] }); // 19일까지
  expect(ended.course.status).toBe('registered');
  expect(ended.together).toEqual([]);
  expect(ended.apart).toHaveLength(1);
});

test('약 시간의 약은 넣은 날부터 계속 먹는 것으로 비교한다', async () => {
  const taking = await check({ visits: [], schedule: [timetable('심바스타틴', '2026-10-01')] });
  expect(taking.course.status).toBe('needs_check');
  const later = await check({ visits: [], schedule: [timetable('심바스타틴', '2026-12-25')] });
  expect(later.course.status).toBe('registered');
});

test('며칠 치인지 모르는 처방은 길게 잡아 비교한다', async () => {
  const unsure = await check({ schedule: [], visits: [visit('2026-12-01', null)] });
  expect(unsure.course.status).toBe('needs_check');
  expect(unsure.together[0]?.place).toContain('며칠 치인지 몰라');
});

test('같은 약이 여러 곳에 적혀 있어도 경고는 한 번만 한다', async () => {
  const both = await check({
    schedule: [timetable('심바스타틴 20mg', '2026-10-01')],
    visits: [visit('2026-12-14', 30)],
  });
  expect(both.together).toHaveLength(2);
  expect(both.course.warning.split('\n')).toHaveLength(1);
});

test('약 일정에서 골라 시간을 정한 약은 두 번 비교하지 않는다', () => {
  const timed = scheduled({ id: 'm1', name: '심바스타틴정', since: '2026-12-20', courseId: 'c1' });
  expect(otherMedicines({ visits: [], schedule: [timed] })).toEqual([]);
});

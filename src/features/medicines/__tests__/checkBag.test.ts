import { checkBag } from '../checkBag';
import { type Course, type CourseInput, overlaps } from '../course';
import * as drugData from '../drugData';

const input = (name: string, dispensedOn = '2026-12-10', days = 5): CourseInput => ({
  name,
  ingredient: '',
  dispensedOn,
  days,
});
const saved = (name: string, dispensedOn?: string, extra: Partial<Course> = {}): Course => ({
  ...input(name, dispensedOn),
  id: name,
  status: 'registered',
  unrecognized: false,
  warning: '',
  ...extra,
});
async function check(bag: CourseInput[], existing: Course[], corrected = true) {
  const result = await checkBag(bag, existing, corrected);
  if (result.kind !== 'checked') throw new Error('missing');
  return result.results;
}

afterEach(() => jest.restoreAllMocks());

test('끝나는 날과 시작하는 날이 같으면 겹친다', () => {
  const base = input('', '2026-12-10', 5); // 10일 ~ 14일
  expect(overlaps(base, input('', '2026-12-14', 1))).toBe(true);
  expect(overlaps(base, input('', '2026-12-15', 1))).toBe(false);
  expect(overlaps(base, input('', '2026-12-08', 3))).toBe(true);
  expect(overlaps(base, input('', '2026-12-08', 2))).toBe(false);
  expect(overlaps(base, input('', '2026-12-01', 60))).toBe(true);
});

test('기간이 겹치는 기존 약과 문제가 있으면 확인 필요', async () => {
  const [result] = await check([input('클래리트로마이신정')], [saved('심바스타틴정')]);
  expect(result?.course).toMatchObject({ status: 'needs_check', unrecognized: false });
  expect(result?.course.warning).toContain('심바스타틴정');
  expect(result?.together).toMatchObject([{ name: '심바스타틴정' }]);
});

test('기간이 겹치지 않거나 같은 봉투면 비교하지 않는다', async () => {
  const [apart] = await check([input('클래리트로마이신정')], [saved('심바스타틴정', '2026-11-01')]);
  expect(apart).toMatchObject({
    course: { status: 'registered' },
    together: [],
    apart: [{ name: '심바스타틴정' }],
  });
  const bag = await check([input('심바스타틴정'), input('클래리트로마이신정')], []);
  expect(bag.map(({ course }) => course.status)).toEqual(['registered', 'registered']);
});

test('못 찾으면 정정을 한 번 요청하고, 그 뒤에는 한 번 더 찾고 미인식으로 둔다', async () => {
  const find = jest.spyOn(drugData, 'findDrug');
  const bag = [input('심바스타틴정'), input('없는약')];
  expect(await checkBag(bag, [], false)).toEqual({ kind: 'missing', missing: [1] });
  expect(find).toHaveBeenCalledTimes(2);
  find.mockClear();
  const results = await check(bag, []);
  expect(find.mock.calls.filter(([course]) => course.name === '없는약')).toHaveLength(2);
  expect(results.map(({ course }) => [course.status, course.unrecognized])).toEqual([
    ['registered', false],
    ['unchecked', true],
  ]);
});

test('겹치는 기존 약이 미인식이면 비교하지 못했다고 남긴다', async () => {
  const old = saved('없는약', undefined, { status: 'confirmed', unrecognized: true });
  const [result] = await check([input('암로디핀정')], [old]);
  expect(result?.notCompared).toEqual(['없는약']);
});

test('자료에 연결하지 못하면 미인식으로 넘기지 않고 실패한다', async () => {
  jest.spyOn(drugData, 'findProblem').mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(checkBag([input('클래리트로마이신정')], [saved('심바스타틴정')], true)).rejects.toThrow();
});

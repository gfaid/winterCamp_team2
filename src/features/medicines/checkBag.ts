// 새 약봉투의 약을 기존 약과 비교한다. 같은 봉투의 약끼리는 비교하지 않는다.
import { type Course, type CourseInput, lastDay, type NewCourse } from './course';
import { findDrug, findProblem } from './drugData';

type Period = Pick<Course, 'dispensedOn' | 'days'>;

export const overlaps = (a: Period, b: Period): boolean =>
  a.dispensedOn <= lastDay(b) && b.dispensedOn <= lastDay(a);

export type Checked = {
  course: NewCourse;
  /** 기간이 겹치는 기존 약이 있는지 */
  overlapped: boolean;
  /** 기간이 겹치지만 자료에 없어 비교하지 못한 기존 약 */
  notCompared: string[];
};
export type BagCheck =
  /** 못 찾은 약의 순서. 이름을 고쳐 달라고 한다. */
  { kind: 'missing'; missing: number[] } | { kind: 'checked'; results: Checked[] };

/** @param corrected 이름 정정을 이미 한 번 요청했는지 */
export async function checkBag(
  bag: CourseInput[],
  existing: Course[],
  corrected: boolean,
): Promise<BagCheck> {
  const find = () => Promise.all(bag.map((course) => findDrug(course.name)));
  let ids = await find();
  if (ids.includes(null)) {
    if (!corrected) {
      return { kind: 'missing', missing: ids.flatMap((id, i) => (id === null ? [i] : [])) };
    }
    // 정정한 뒤에도 없으면 한 번 더 대조한다.
    const again = await find();
    ids = ids.map((id, i) => id ?? again[i] ?? null);
  }
  const results = await Promise.all(bag.map((course, i) => checkOne(course, ids[i]!, existing)));
  return { kind: 'checked', results };
}

async function checkOne(
  course: CourseInput,
  id: string | null,
  existing: Course[],
): Promise<Checked> {
  const others = existing.filter((other) => overlaps(course, other));
  const overlapped = others.length > 0;
  if (id === null) {
    return {
      course: { ...course, status: 'unchecked', unrecognized: true, warning: '' },
      overlapped,
      notCompared: [],
    };
  }
  const warnings: string[] = [];
  const notCompared: string[] = [];
  for (const other of others) {
    const otherId = other.unrecognized ? null : await findDrug(other.name);
    if (otherId === null) {
      notCompared.push(other.name);
      continue;
    }
    const problem = await findProblem(id, otherId);
    if (problem) warnings.push(`${other.name}: ${problem}`);
  }
  return {
    course: {
      ...course,
      status: warnings.length > 0 ? 'needs_check' : 'registered',
      unrecognized: false,
      warning: warnings.join('\n'),
    },
    overlapped,
    notCompared,
  };
}

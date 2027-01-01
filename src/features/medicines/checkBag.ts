// 새 약봉투의 약을 기존 약과 비교한다. 같은 봉투의 약끼리는 비교하지 않는다.
import { type CourseInput, type Existing, type NewCourse, overlaps } from './course';
import { type Drug, findDrug, findProblem } from './drugData';

export type Checked = {
  course: NewCourse;
  /** 먹는 기간이 겹쳐서 비교한 기존 약 */
  together: Existing[];
  /** 먹는 기간이 겹치지 않아 비교하지 않은 기존 약 */
  apart: Existing[];
  /** 기간이 겹치지만 자료에 없어 비교하지 못한 기존 약 */
  notCompared: string[];
};
export type BagCheck =
  /** 못 찾은 약의 순서. 이름을 고쳐 달라고 한다. */
  { kind: 'missing'; missing: number[] } | { kind: 'checked'; results: Checked[] };

/** @param corrected 이름 정정을 이미 한 번 요청했는지 */
export async function checkBag(
  bag: CourseInput[],
  existing: Existing[],
  corrected: boolean,
): Promise<BagCheck> {
  const find = () => Promise.all(bag.map((course) => findDrug(course)));
  let drugs = await find();
  if (drugs.includes(null)) {
    if (!corrected) {
      return { kind: 'missing', missing: drugs.flatMap((drug, i) => (drug === null ? [i] : [])) };
    }
    // 정정한 뒤에도 없으면 한 번 더 대조한다.
    const again = await find();
    drugs = drugs.map((drug, i) => drug ?? again[i] ?? null);
  }
  const results = await Promise.all(bag.map((course, i) => checkOne(course, drugs[i]!, existing)));
  return { kind: 'checked', results };
}

async function checkOne(
  course: CourseInput,
  drug: Drug | null,
  existing: Existing[],
): Promise<Checked> {
  const together = existing.filter((other) => overlaps(course, other));
  const apart = existing.filter((other) => !overlaps(course, other));
  if (drug === null) {
    return {
      course: { ...course, status: 'unchecked', unrecognized: true, warning: '' },
      together,
      apart,
      notCompared: [],
    };
  }
  // 같은 약이 여러 곳에 적혀 있어도 한 번만 알린다.
  const warnings = new Set<string>();
  const notCompared = new Set<string>();
  for (const other of together) {
    const otherDrug = await findDrug(other);
    if (otherDrug === null) {
      notCompared.add(other.name);
      continue;
    }
    const problem = await findProblem(drug, otherDrug);
    if (problem) warnings.add(`${other.name}: ${problem}`);
  }
  return {
    course: {
      ...course,
      status: warnings.size > 0 ? 'needs_check' : 'registered',
      unrecognized: false,
      warning: [...warnings].join('\n'),
    },
    together,
    apart,
    notCompared: [...notCompared],
  };
}

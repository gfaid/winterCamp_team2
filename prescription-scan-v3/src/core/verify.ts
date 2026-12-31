// C 단계: 휴대폰이 읽은 글자와 대조, 의약품 DB 대조, 다음에 할 일 정하기
import type {
  Analysis,
  CheckedMedicine,
  DrugCheck,
  DrugDirectory,
  NewPrescription,
  Problem,
} from './types';

/** 임시 기준이다. 실제 약봉투와 처방전으로 재 본 뒤 바꾼다. */
export const LIMITS = {
  /** 오류 비율이 이만큼이면 다시 찍는다. */
  retakeRatio: 0.3,
  /** 첫 촬영을 포함한 촬영 횟수. 마지막 촬영에서는 다시 찍지 않고 정정으로 간다. */
  maxCaptures: 2,
};

export const NAMELESS = '이름을 읽지 못한 약';

/**
 * 1회째 대조: AI가 찾은 약을 휴대폰이 읽은 글자와 맞춰 보고, 이름을 의약품 DB에서 찾는다.
 * texts는 휴대폰이 읽은 줄이다. 약봉투의 작은 글자는 휴대폰이 자주 못 읽으므로, 찾지 못한 것만으로는
 * 묻지 않는다.
 */
export async function verify(
  { medicines: found, unreadable }: Analysis,
  texts: string[],
  directory: DrugDirectory,
): Promise<CheckedMedicine[]> {
  const checks = await checkNames(
    found.map((medicine) => medicine.name),
    directory,
  );
  const medicines = found.map((medicine, index): CheckedMedicine => {
    const sources = similarTexts(medicine.name, texts);
    const check = checks[index] ?? 'not_checked';
    const unclear = medicine.uncertain || strengthDiffers(medicine.name, sources);
    const problem: Problem | null =
      check === 'matched' ? null : check === 'not_found' ? 'not_found' : unclear ? 'unclear' : null;
    return { ...medicine, key: `found-${index}`, check, problem, sourceText: sources[0] ?? '' };
  });
  const missed = Array.from({ length: unreadable }, (_, index): CheckedMedicine => ({
    key: `missed-${index}`,
    name: '',
    dosage: '',
    timesPerDay: null,
    days: null,
    instruction: '',
    uncertain: true,
    check: 'not_checked',
    problem: 'missed',
    sourceText: '',
  }));
  return [...medicines, ...missed];
}

const letters = (text: string) => text.replace(/[^가-힣A-Za-z]/g, '').toLowerCase();

/** 이름과 글자가 60% 넘게 이어지는 줄. 많이 닮은 것부터 */
export function similarTexts(name: string, texts: string[]): string[] {
  // 괄호 안의 성분명과 용량은 인쇄가 잘리거나 다른 칸에 있을 수 있어 앞의 이름만 본다.
  const key = letters(name.split(/[(/\d]/)[0] || name);
  if (key.length < 2) return [];
  return texts
    .map((text) => ({ text, score: commonLength(key, letters(text)) / key.length }))
    .filter(({ score }) => score >= 0.6)
    .sort((a, b) => b.score - a.score)
    .map(({ text }) => text);
}

/** 순서대로 겹치는 글자 수 */
function commonLength(a: string, b: string): number {
  let row = new Array<number>(b.length + 1).fill(0);
  for (const letter of a) {
    const next = [0];
    for (let i = 1; i <= b.length; i += 1) {
      next[i] = letter === b[i - 1] ? row[i - 1]! + 1 : Math.max(row[i]!, next[i - 1]!);
    }
    row = next;
  }
  return row[b.length]!;
}

const STRENGTH = /(\d+(?:\.\d+)?)\s*(?:mg|㎎|밀리그)/i;

/** 용량이 다르면 다른 약이다. 닮은 줄에 용량이 적혀 있는데 하나도 같지 않으면 확인을 부탁한다. */
function strengthDiffers(name: string, sources: string[]): boolean {
  const strength = STRENGTH.exec(name)?.[1];
  const written = sources.flatMap((text) => STRENGTH.exec(text)?.[1] ?? []);
  return (
    strength !== undefined &&
    written.length > 0 &&
    !written.some((value) => Number(value) === Number(strength))
  );
}

async function checkNames(names: string[], directory: DrugDirectory): Promise<DrugCheck[]> {
  return names.length > 0 ? directory.check(names) : [];
}

export type Decision = 'save' | 'correct' | 'retake' | 'nothing';

/** 오류 비율 = (이름을 못 읽은 약 + 확실하지 않은 약) ÷ 찾은 약의 수 */
export function errorRatio(medicines: CheckedMedicine[]): number {
  if (medicines.length === 0) return 1;
  return medicines.filter((medicine) => medicine.problem !== null).length / medicines.length;
}

export function decide(medicines: CheckedMedicine[], captures: number): Decision {
  const ratio = errorRatio(medicines);
  if (ratio === 0) return 'save';
  if (ratio >= LIMITS.retakeRatio && captures < LIMITS.maxCaptures) return 'retake';
  return medicines.length > 0 ? 'correct' : 'nothing';
}

export type Correction = {
  name: string;
  dosage: string;
  timesPerDay: number | null;
  days: number | null;
  /** 약이 아니라고 사용자가 뺀 것 */
  removed: boolean;
};

/**
 * 2회째이자 마지막 대조. 정정한 약만 다시 찾아보고, 그래도 없거나 이름이 비어 있으면
 * `not_found`(미확인)로 남긴다. 더 묻지 않는다.
 */
export async function recheck(
  medicines: CheckedMedicine[],
  corrections: Record<string, Correction>,
  directory: DrugDirectory,
): Promise<CheckedMedicine[]> {
  const kept = medicines
    .filter((medicine) => !(medicine.problem && corrections[medicine.key]?.removed))
    .map((medicine) => {
      const fix = medicine.problem ? corrections[medicine.key] : undefined;
      if (!fix) return medicine;
      const { removed: _, ...values } = fix;
      return { ...medicine, ...values, name: fix.name.trim(), dosage: fix.dosage.trim() };
    });
  const again = kept.filter((medicine) => medicine.problem !== null && medicine.name !== '');
  const checks = await checkNames(
    again.map((medicine) => medicine.name),
    directory,
  );
  const results = new Map(again.map((medicine, index) => [medicine.key, checks[index]]));
  return kept.map((medicine) => {
    if (medicine.problem === null) return medicine;
    if (medicine.name === '') {
      return {
        ...medicine,
        name: medicine.sourceText.slice(0, 60) || NAMELESS,
        check: 'not_found',
      };
    }
    const check = results.get(medicine.key) ?? 'not_checked';
    return { ...medicine, check, problem: check === 'not_found' ? 'not_found' : null };
  });
}

export function toPrescription(
  medicines: CheckedMedicine[],
  visitId: string | null,
): NewPrescription {
  return {
    visitId,
    medicines: medicines.map(({ name, dosage, timesPerDay, days, instruction, check }) => ({
      name,
      dosage,
      timesPerDay,
      days,
      instruction,
      check,
      confirmed: false,
    })),
  };
}

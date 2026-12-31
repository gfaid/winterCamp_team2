// C 단계: 행 수 대조와 인식률 검증, 의약품 DB 대조, 다음에 할 일 정하기
import type {
  CheckedMedicine,
  DrugCheck,
  DrugDirectory,
  FoundMedicine,
  NewPrescription,
  Problem,
  Row,
} from './types';

/** 임시 기준이다. 실제 처방전으로 재 본 뒤 바꾼다. */
export const LIMITS = {
  /** 오류 비율이 이만큼이면 다시 찍는다. */
  retakeRatio: 0.3,
  /** 첫 촬영을 포함한 촬영 횟수. 마지막 촬영에서는 다시 찍지 않고 정정으로 간다. */
  maxCaptures: 2,
  /** 글자 인식의 신뢰도가 이보다 낮으면 잘못 읽었을 수 있다고 본다. */
  minConfidence: 0.5,
};

export const NAMELESS = '이름을 읽지 못한 약';

/** 1회째 대조: 약이 적힌 행과 AI가 찾은 약을 맞춰 보고, 이름을 의약품 DB에서 찾는다. */
export async function verify(
  rows: Row[],
  found: FoundMedicine[],
  directory: DrugDirectory,
): Promise<CheckedMedicine[]> {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const checks = await checkNames(
    found.map((medicine) => medicine.name),
    directory,
  );
  const medicines = found.map((medicine, index): CheckedMedicine => {
    const sources = medicine.rowIds.flatMap((id) => byId.get(id) ?? []);
    const check = checks[index] ?? 'not_checked';
    const blurry = sources.some((row) => (row.confidence ?? 1) < LIMITS.minConfidence);
    const problem: Problem | null =
      check === 'matched'
        ? null
        : check === 'not_found'
          ? 'not_found'
          : medicine.uncertain || blurry
            ? 'unclear'
            : null;
    return {
      ...medicine,
      key: `found-${index}`,
      check,
      problem,
      sourceText: sources.map((row) => row.text).join(' '),
    };
  });

  const used = new Set(found.flatMap((medicine) => medicine.rowIds));
  const missed = rows
    .filter((row) => row.looksLikeMedicine && !used.has(row.id))
    .map((row): CheckedMedicine => ({
      key: `missed-${row.id}`,
      name: '',
      dosage: '',
      timesPerDay: null,
      days: null,
      instruction: '',
      rowIds: [row.id],
      uncertain: true,
      check: 'not_checked',
      problem: 'missed',
      sourceText: row.text,
    }));

  // 처방전에 적힌 순서대로 보여 준다.
  const order = (medicine: CheckedMedicine) => Math.min(...medicine.rowIds);
  return [...medicines, ...missed].sort((a, b) => order(a) - order(b));
}

async function checkNames(names: string[], directory: DrugDirectory): Promise<DrugCheck[]> {
  return names.length > 0 ? directory.check(names) : [];
}

export type Decision = 'save' | 'correct' | 'retake' | 'nothing';

/** 오류 비율 = (놓친 행 + 잘못 읽은 약) ÷ 처방전의 약 행 수 */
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
  /** 약이 아닌 행이라고 사용자가 뺀 것 */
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

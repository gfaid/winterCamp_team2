// C 단계: 행 수 대조, 의약품 DB 대조, 다음에 할 일 정하기
import { isAmountsOnly } from './rows';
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
    const problem: Problem | null =
      check === 'matched'
        ? null
        : check === 'not_found'
          ? 'not_found'
          : medicine.uncertain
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

  const missed = missedRows(rows, found).map((row): CheckedMedicine => ({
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

  // 처방전에 적힌 순서대로 보여 준다. 근거가 된 행이 없는 약은 받은 순서대로 뒤에 둔다.
  const order = (medicine: CheckedMedicine) =>
    Math.min(...medicine.rowIds, Number.MAX_SAFE_INTEGER);
  return [...medicines, ...missed].sort((a, b) => order(a) - order(b));
}

const squash = (text: string) => text.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');

/**
 * 약이 적힌 행인데 AI의 답에 없는 것. 이미 찾은 약을 또 묻지 않도록, 숫자 칸만 따로 읽힌 행과
 * AI가 행 번호를 빠뜨렸거나 잘못 댄 약의 행은 뺀다.
 */
function missedRows(rows: Row[], found: FoundMedicine[]): Row[] {
  const used = new Set(found.flatMap((medicine) => medicine.rowIds));
  const texts = new Map(rows.map((row) => [row.id, squash(row.text)]));
  // 댄 행에 이름이 없는 약. 하나가 한 행만 설명한다. 같은 약이 두 번 적혔을 수 있다.
  const loose = found
    .map((medicine) => ({ name: squash(medicine.name), rowIds: medicine.rowIds }))
    .filter(
      ({ name, rowIds }) => name !== '' && !rowIds.some((id) => texts.get(id)?.includes(name)),
    );
  return rows.filter((row) => {
    if (!row.looksLikeMedicine || used.has(row.id) || isAmountsOnly(row.text)) return false;
    const index = loose.findIndex(({ name }) => texts.get(row.id)?.includes(name));
    if (index >= 0) loose.splice(index, 1);
    return index < 0;
  });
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

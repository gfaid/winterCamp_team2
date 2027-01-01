// 약 하나와 먹는 기간. 날짜는 모두 'YYYY-MM-DD'이고 이 모양은 글자 순서가 날짜 순서와 같다.
import { isValidDate } from '@/features/records/model/format';
import { formatDate } from '@/lib/format';

export type CourseInput = {
  name: string;
  ingredient: string;
  /** 조제일. 이날부터 먹는 것으로 본다. */
  dispensedOn: string;
  days: number;
};
export type CheckStatus = 'unchecked' | 'registered' | 'needs_check' | 'confirmed';
export type NewCourse = CourseInput & {
  status: CheckStatus;
  /** 식약처 자료에서 찾지 못한 약 */
  unrecognized: boolean;
  /** 확인이 필요한 이유 */
  warning: string;
};
export type Course = NewCourse & { id: string };
/** 새 약과 비교할 기존 약. 약 일정 말고 다른 곳에 적힌 약이면 어디인지 place에 적는다. */
export type Existing = CourseInput & { id: string; place?: string };

/** 끝나는 날 없이 계속 먹는 약의 복용 일수 */
export const ONGOING_DAYS = 36500;

type Period = Pick<Course, 'dispensedOn' | 'days'>;

/** 먹는 마지막 날. 3일치면 조제일을 포함해 3일째 되는 날 */
export function lastDay({ dispensedOn, days }: Period): string {
  const date = new Date(`${dispensedOn}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days - 1);
  return date.toISOString().slice(0, 10);
}

/** 먹는 첫날과 마지막 날 */
export const periodText = (course: Period): string =>
  course.days >= ONGOING_DAYS
    ? `${formatDate(course.dispensedOn)}부터 계속`
    : `${formatDate(course.dispensedOn)} ~ ${formatDate(lastDay(course))}`;

/** 하루라도 함께 먹는지 */
export const overlaps = (a: Period, b: Period): boolean =>
  a.dispensedOn <= lastDay(b) && b.dispensedOn <= lastDay(a);

/** 확인이 필요한 약에 붙는 표시. 등록됐거나 확인한 약에는 없다. */
export function courseMark({ status, unrecognized }: Course): string | undefined {
  if (status === 'needs_check') return '⚠ 확인 필요';
  if (status === 'unchecked') return unrecognized ? '미인식' : '확인 전';
  return undefined;
}

export type Together = { id: string; name: string; from: string; to: string };

/** 경고에 나온 기존 약마다 이 약과 함께 먹는 첫날과 마지막 날 */
export function dangerPeriods(course: Course, existing: Existing[]): Together[] {
  const warnings = course.warning.split('\n');
  return existing
    .filter((other) => other.id !== course.id && overlaps(course, other))
    .filter(({ name }) => warnings.some((warning) => warning.startsWith(`${name}: `)))
    .map((other) => ({
      id: other.id,
      name: other.name,
      from: course.dispensedOn > other.dispensedOn ? course.dispensedOn : other.dispensedOn,
      to: lastDay(course) < lastDay(other) ? lastDay(course) : lastDay(other),
    }));
}

/**
 * 그날 붙일 표시. ⚠는 함께 먹으면 안 되는 약을 둘 다 먹는 날에만 붙는다.
 * 기존 약을 지웠거나 이름을 바꿔 기간을 알 수 없으면, 경고를 놓치지 않게 먹는 날 모두에 붙인다.
 */
export function courseMarkOn(
  day: string,
  course: Course,
  existing: Existing[],
): string | undefined {
  if (course.status === 'needs_check') {
    const periods = dangerPeriods(course, existing);
    if (periods.length > 0 && !periods.some(({ from, to }) => from <= day && day <= to)) {
      return undefined;
    }
  }
  return courseMark(course);
}

export type MedicineDraft = { name: string; ingredient: string; days: string };
/** 약봉투 하나. 조제일은 같고 약은 여러 개일 수 있다. */
export type Draft = { dispensedOn: string; medicines: MedicineDraft[] };

export const EMPTY_DRAFT: Draft = {
  dispensedOn: '',
  medicines: [{ name: '', ingredient: '', days: '' }],
};

// 아직 비어 있는 칸은 잘못이라고 하지 않는다.
export function dateError(text: string, today: string): string | null {
  const date = text.trim();
  if (!date) return null;
  if (!isValidDate(date)) return '날짜를 2026-06-20처럼 적어 주세요.';
  return date > today ? '조제일이 오늘보다 뒤예요. 다시 확인해 주세요.' : null;
}

const readDays = (text: string) => (/^\d{1,3}$/.test(text.trim()) ? Number(text) : 0);

export function daysError(text: string): string | null {
  const days = readDays(text);
  return text.trim() && (days < 1 || days > 365) ? '1부터 365까지 숫자로 적어 주세요.' : null;
}

/** 약 하나를 저장할 모양으로 바꾼다. 덜 적었거나 틀린 칸이 있으면 null */
export function toCourse(
  dispensedOn: string,
  medicine: MedicineDraft,
  today: string,
): CourseInput | null {
  const name = medicine.name.trim();
  const date = dispensedOn.trim();
  if (!name || !date || !medicine.days.trim()) return null;
  if (dateError(date, today) || daysError(medicine.days)) return null;
  return {
    name,
    ingredient: medicine.ingredient.trim(),
    dispensedOn: date,
    days: readDays(medicine.days),
  };
}

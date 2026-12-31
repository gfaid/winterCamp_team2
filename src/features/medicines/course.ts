// 약 하나와 먹는 기간. 날짜는 모두 'YYYY-MM-DD'이고 이 모양은 글자 순서가 날짜 순서와 같다.
import { isValidDate } from '@/features/records/model/format';

export type CourseInput = {
  name: string;
  ingredient: string;
  /** 조제일. 이날부터 먹는 것으로 본다. */
  dispensedOn: string;
  days: number;
};
export type Course = CourseInput & { id: string };

/** 먹는 마지막 날. 3일치면 조제일을 포함해 3일째 되는 날 */
export function lastDay({ dispensedOn, days }: Pick<Course, 'dispensedOn' | 'days'>): string {
  const date = new Date(`${dispensedOn}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days - 1);
  return date.toISOString().slice(0, 10);
}

export type Draft = { name: string; ingredient: string; dispensedOn: string; days: string };
export type DraftErrors = { dispensedOn: string | null; days: string | null };

/** 적은 내용을 확인한다. 아직 비어 있는 칸은 잘못이라고 하지 않는다. */
export function readDraft(
  draft: Draft,
  today: string,
): { input: CourseInput | null; errors: DraftErrors } {
  const name = draft.name.trim();
  const dispensedOn = draft.dispensedOn.trim();
  const daysText = draft.days.trim();
  const days = /^\d{1,3}$/.test(daysText) ? Number(daysText) : 0;
  const errors: DraftErrors = {
    dispensedOn: !dispensedOn
      ? null
      : !isValidDate(dispensedOn)
        ? '날짜를 2026-06-20처럼 적어 주세요.'
        : dispensedOn > today
          ? '조제일이 오늘보다 뒤예요. 다시 확인해 주세요.'
          : null,
    days: daysText && (days < 1 || days > 365) ? '1부터 365까지 숫자로 적어 주세요.' : null,
  };
  const ready = name && dispensedOn && daysText && !errors.dispensedOn && !errors.days;
  return {
    input: ready ? { name, ingredient: draft.ingredient.trim(), dispensedOn, days } : null,
    errors,
  };
}

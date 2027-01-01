// "기능 확인하기"에서 사진 대신 쓰는 예시 약봉투
import type { Draft } from '@/features/medicines/course';
import { addDays } from '@b/lib/time';

export const BASE = '심바스타틴정';
export const PROBLEM = '클래리트로마이신정';

export type TryCase = 'base' | 'apart' | 'problem';
export const isTryCase = (value?: string): value is TryCase =>
  value === 'base' || value === 'apart' || value === 'problem';

/** apart와 problem은 같은 약이고 먹는 날만 다르다. 기간이 결과를 바꾸는 것을 볼 수 있다. */
export function tryDraft(kind: TryCase, today: string): Draft {
  return kind === 'base'
    ? {
        dispensedOn: today,
        medicines: [{ name: BASE, ingredient: '심바스타틴', days: '7' }],
      }
    : {
        dispensedOn: kind === 'apart' ? addDays(today, -30) : today,
        medicines: [{ name: PROBLEM, ingredient: '클래리트로마이신', days: '5' }],
      };
}

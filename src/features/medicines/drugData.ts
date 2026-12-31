// 식약처 자료를 찾는 자리. API를 연결하면 이 파일만 바꾼다.
// 찾지 못한 것(null)과 연결하지 못한 것(예외)을 꼭 구분한다. 예외가 나면 저장하지 않는다.
import { env } from '@/lib/env';

/** API가 없는 동안에는 데모에서만 예시로 흐름을 본다. 실제 앱에서는 "확인 전"으로 저장한다. */
export const canCheck = env.demoMode;

export const SAMPLE_NOTE =
  '시험용이에요. 식약처 자료 대신 예시약 가, 나, 다만 찾을 수 있어요. 실제 약에 쓰지 마세요.';

const SAMPLE_DRUGS = ['예시약가', '예시약나', '예시약다'];

/** 약 이름으로 자료의 약을 찾는다. 없으면 null */
export async function findDrug(name: string): Promise<string | null> {
  const id = name.replace(/\s/g, '');
  return SAMPLE_DRUGS.includes(id) ? id : null;
}

/** 두 약을 함께 먹을 때 자료에 적힌 문제. 없으면 null */
export async function findProblem(a: string, b: string): Promise<string | null> {
  return [a, b].sort().join() === '예시약가,예시약다' ? '함께 먹으면 안 되는 약이에요 (예시)' : null;
}

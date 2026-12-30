import { useQuery } from '@tanstack/react-query';

import { errorMessage, unwrap } from '@/lib/errorMessage';
import { demoDb } from '@b/lib/db';

/** 한 가족의 보호자 수. 데이터베이스(server/schema.sql)가 막고, 화면은 미리 알려 준다. */
export const MAX_GUARDIANS = 2;
export const LIMIT_MESSAGE = `한 가족의 보호자는 최대 ${MAX_GUARDIANS}명이에요. 지금 보호자와 연결을 끊으면 다른 분이 보호자가 될 수 있어요.`;

/** 우리 가족의 보호자. 답을 기다리는 요청도 센다. */
export function useGuardianIds(userId: string | null) {
  return useQuery({
    queryKey: ['family', 'guardians', userId],
    enabled: userId !== null,
    queryFn: () => unwrap(demoDb.rpc('family_guardians', {})),
  });
}

/** 이 사람이 보호자가 될 자리가 있는지 */
export const canGuard = (guardians: string[], id: string) =>
  guardians.includes(id) || guardians.length < MAX_GUARDIANS;

export function familyError(error: unknown): string {
  const code = (error as { message?: unknown } | null)?.message;
  return code === 'guardian_limit' ? LIMIT_MESSAGE : errorMessage(error);
}

import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/contracts';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { AppText } from '@/ui';
import { demoDb } from '@b/lib/db';

/** 한 가족의 보호자 수. 데이터베이스(server/schema.sql)도 막는다. */
export const MAX_GUARDIANS = 2;

/** 우리 가족의 보호자. 보호자가 아닌 가족은 모두 피보호자다. */
export function useGuardianIds() {
  const { userId } = useSession();
  return useQuery({
    queryKey: ['family', 'guardians', userId],
    enabled: userId !== null,
    queryFn: async () =>
      (
        await unwrap(demoDb.from('subscription_members').select('user_id').eq('guardian', true))
      ).map((row) => row.user_id),
  });
}

export function guardianError(error: unknown): string {
  const code = (error as { message?: unknown } | null)?.message;
  return code === 'guardian_limit'
    ? `보호자는 최대 ${MAX_GUARDIANS}명까지 정할 수 있어요.`
    : errorMessage(error);
}

/** 보호자가 무엇을 볼 수 있는지, 플랜에 들어오기 전과 보호자를 정할 때 알린다. */
export const AccessNotice = () => (
  <AppText tone="muted">
    가족의 보호자는 나머지 가족의 진료 기록, 녹음, 대화 글, 건강 정보까지 모두 보고 대신 쓸 수
    있어요.
  </AppText>
);

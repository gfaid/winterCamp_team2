import { isSuppressed, markNotified, readLastNotified } from '@/features/visit/arrival/suppression';

/** 휴대폰의 도착 알림(task.ts)과 같은 규칙: 같은 병원은 3시간 안에 다시 알리지 않는다. */
export async function arrive(hospitalId: string): Promise<'alert' | 'suppressed'> {
  const now = Date.now();
  if (isSuppressed(await readLastNotified(hospitalId), now)) return 'suppressed';
  await markNotified(hospitalId, now);
  return 'alert';
}

/** 데모에서 알림을 바로 다시 보려고 마지막으로 알린 때를 지운다. */
export const forgetArrival = (hospitalId: string) => markNotified(hospitalId, 0);

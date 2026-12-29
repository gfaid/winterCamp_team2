import AsyncStorage from '@react-native-async-storage/async-storage';

/** 같은 병원은 이 시간 안에 다시 알리지 않는다. */
export const SUPPRESS_MS = 3 * 60 * 60 * 1000;

const storageKey = (hospitalId: string) => `arrival.lastNotified.${hospitalId}`;

export function isSuppressed(lastNotifiedAt: number | null, now: number): boolean {
  if (lastNotifiedAt === null || !Number.isFinite(lastNotifiedAt)) return false;
  const elapsed = now - lastNotifiedAt;
  // 저장된 시각이 미래라면(기기 시계를 되돌린 경우) 무시한다.
  return elapsed >= 0 && elapsed < SUPPRESS_MS;
}

export async function readLastNotified(hospitalId: string): Promise<number | null> {
  const value = await AsyncStorage.getItem(storageKey(hospitalId));
  return value === null ? null : Number(value);
}

export async function markNotified(hospitalId: string, now: number): Promise<void> {
  await AsyncStorage.setItem(storageKey(hospitalId), String(now));
}

import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { type ArrivalHospital, buildRegions } from './regions';
import { ARRIVAL_TASK } from './task';

export type GeofenceStatus = 'active' | 'off' | 'no_permission' | 'unsupported' | 'error';

async function apply(hospitals: readonly ArrivalHospital[]): Promise<GeofenceStatus> {
  if (Platform.OS === 'web') return 'unsupported';
  try {
    const regions = buildRegions(hospitals);
    if (regions.length === 0) {
      if (await Location.hasStartedGeofencingAsync(ARRIVAL_TASK)) {
        await Location.stopGeofencingAsync(ARRIVAL_TASK);
      }
      return 'off';
    }
    const background = await Location.getBackgroundPermissionsAsync();
    if (!background.granted) return 'no_permission';
    // 다시 호출하면 기존 영역 목록을 새 목록으로 바꾼다.
    await Location.startGeofencingAsync(ARRIVAL_TASK, regions);
    return 'active';
  } catch {
    return 'error';
  }
}

// 빠르게 여러 번 바꿔도 마지막 목록이 남도록 차례대로 등록한다.
let queue: Promise<unknown> = Promise.resolve();

export function syncArrivalGeofences(
  hospitals: readonly ArrivalHospital[],
): Promise<GeofenceStatus> {
  const result = queue.then(() => apply(hospitals));
  queue = result;
  return result;
}

/** 로그아웃이나 계정 삭제 때 감시를 모두 끈다. */
export async function stopArrivalGeofencing(): Promise<void> {
  await syncArrivalGeofences([]);
}

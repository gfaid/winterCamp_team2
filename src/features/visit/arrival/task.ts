/**
 * 병원 도착 감지 작업. 앱이 꺼진 상태에서도 실행되므로 앱 루트에서 이 파일을 import 해야 한다.
 * 위치는 도착 알림에만 쓰고, 여기서 녹음을 시작하지 않는다.
 */
import { LocationGeofencingEventType, type LocationRegion } from 'expo-location';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { isSuppressed, markNotified, readLastNotified } from './suppression';

export const ARRIVAL_TASK = 'caremate-arrival-geofence';
export const ARRIVAL_CHANNEL_ID = 'arrival';
/** 잠금 화면에 보이므로 병원 이름이나 병명을 넣지 않는다 (계약 6절 5항). */
export const ARRIVAL_BODY = '병원에 도착하셨나요? 진료 준비를 시작할게요';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ArrivalResult = 'notified' | 'suppressed' | 'ignored';

export type GeofenceEvent = {
  data?: { eventType?: LocationGeofencingEventType; region?: LocationRegion } | null;
  error?: unknown;
};

export const arrivalPath = (hospitalId: string) => `/visit/new?hospitalId=${hospitalId}`;

export async function ensureArrivalChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ARRIVAL_CHANNEL_ID, {
    name: '병원 도착 알림',
    importance: AndroidImportance.HIGH,
  });
}

async function notifyArrival(hospitalId: string): Promise<ArrivalResult> {
  const now = Date.now();
  if (isSuppressed(await readLastNotified(hospitalId), now)) return 'suppressed';
  await ensureArrivalChannel();
  await Notifications.scheduleNotificationAsync({
    content: { body: ARRIVAL_BODY, data: { path: arrivalPath(hospitalId) } },
    trigger: Platform.OS === 'android' ? { channelId: ARRIVAL_CHANNEL_ID } : null,
  });
  await markNotified(hospitalId, now);
  return 'notified';
}

// 같은 이벤트가 겹쳐 들어와도 한 번만 알리도록 차례대로 처리한다.
let queue: Promise<unknown> = Promise.resolve();

/** 실제 지오펜스 진입과 데모의 '도착 시뮬레이션'이 함께 쓰는 경로. */
export function handleGeofenceEvent({ data, error }: GeofenceEvent): Promise<ArrivalResult> {
  const hospitalId = data?.region?.identifier;
  if (
    error ||
    data?.eventType !== LocationGeofencingEventType.Enter ||
    !hospitalId ||
    !UUID.test(hospitalId)
  ) {
    return Promise.resolve('ignored');
  }
  const result = queue.then(() => notifyArrival(hospitalId));
  queue = result.catch(() => undefined);
  return result;
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask<NonNullable<GeofenceEvent['data']>>(ARRIVAL_TASK, async (event) => {
    // 백그라운드에서는 알려 줄 화면이 없고, 기록도 남기지 않는다.
    await handleGeofenceEvent(event).catch(() => undefined);
  });
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import { isSuppressed, SUPPRESS_MS } from '../suppression';
import { ARRIVAL_BODY, type GeofenceEvent, handleGeofenceEvent } from '../task';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

const ID = '60000000-0000-4000-8000-000000000001';
const OTHER = '60000000-0000-4000-8000-000000000002';
const enter = (identifier: string): GeofenceEvent => ({
  data: { eventType: 1, region: { identifier, latitude: 0, longitude: 0, radius: 150 } },
});
const schedule = jest.mocked(Notifications.scheduleNotificationAsync);

beforeEach(async () => {
  await AsyncStorage.clear();
  schedule.mockClear();
  jest.restoreAllMocks();
});

describe('isSuppressed', () => {
  it('3시간 안에서만 막는다', () => {
    const now = 10 * SUPPRESS_MS;
    expect(isSuppressed(null, now)).toBe(false);
    expect(isSuppressed(now - SUPPRESS_MS + 1, now)).toBe(true);
    expect(isSuppressed(now - SUPPRESS_MS, now)).toBe(false);
    expect(isSuppressed(now + 1000, now)).toBe(false);
  });
});

describe('handleGeofenceEvent', () => {
  it('정해진 문구와 경로로 알린다', async () => {
    await expect(handleGeofenceEvent(enter(ID))).resolves.toBe('notified');
    expect(schedule.mock.calls[0]?.[0].content).toEqual({
      body: ARRIVAL_BODY,
      data: { path: `/visit/new?hospitalId=${ID}` },
    });
  });

  it('같은 병원은 3시간 동안 한 번, 다른 병원은 따로 알린다', async () => {
    const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const results = await Promise.all([
      handleGeofenceEvent(enter(ID)),
      handleGeofenceEvent(enter(ID)),
      handleGeofenceEvent(enter(OTHER)),
    ]);
    expect(results).toEqual(['notified', 'suppressed', 'notified']);
    clock.mockReturnValue(1_000_000 + SUPPRESS_MS);
    await expect(handleGeofenceEvent(enter(ID))).resolves.toBe('notified');
    expect(schedule).toHaveBeenCalledTimes(3);
  });

  it('알림에 실패하면 다음에 다시 시도한다', async () => {
    schedule.mockRejectedValueOnce(new Error('fail'));
    await expect(handleGeofenceEvent(enter(ID))).rejects.toThrow('fail');
    await expect(handleGeofenceEvent(enter(ID))).resolves.toBe('notified');
  });

  it('나가기, 오류, 잘못된 식별자는 무시한다', async () => {
    const exit = enter(ID);
    if (exit.data) exit.data.eventType = 2;
    await expect(handleGeofenceEvent(exit)).resolves.toBe('ignored');
    await expect(handleGeofenceEvent({ ...enter(ID), error: new Error() })).resolves.toBe('ignored');
    await expect(handleGeofenceEvent(enter('../x'))).resolves.toBe('ignored');
    expect(schedule).not.toHaveBeenCalled();
  });
});

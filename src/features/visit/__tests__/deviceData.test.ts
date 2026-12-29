import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

import { stopArrivalGeofencing } from '../arrival/geofencing';
import { clearVisitCache, eraseVisitData } from '../deviceData';
import { retryPendingUploads, uploadRecording } from '../finish';

const mockDelete = jest.fn();
jest.mock('../recorder', () => ({
  recordingFile: () => ({ exists: true, delete: mockDelete, arrayBuffer: async () => new ArrayBuffer(4) }),
}));
jest.mock('../arrival/geofencing', () => ({ stopArrivalGeofencing: jest.fn(async () => undefined) }));
jest.mock('../arrival/data', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn(), storage: { from: jest.fn() } } }));

const remove = jest.fn(async () => ({ error: null as unknown }));
const updatedRows = (rows: unknown[]) =>
  jest.mocked(supabase.from).mockReturnValue({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows[0] ?? null, error: null }) }) }),
    update: () => ({ eq: () => ({ select: async () => ({ data: rows, error: null }) }) }),
  } as never);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  jest.mocked(supabase.storage.from).mockReturnValue({ upload: async () => ({ error: null }), remove } as never);
});

const upload = { visitId: 'v1', patientId: 'p1' };

test('이미 지운 진료의 녹음이 뒤늦게 올라가면 서버에서 다시 지운다', async () => {
  updatedRows([]);
  expect(await uploadRecording(upload)).toBe(true);
  expect(remove).toHaveBeenCalledWith(['p1/v1.wav']);

  remove.mockResolvedValueOnce({ error: 'network' });
  expect(await uploadRecording(upload)).toBe(false); // 못 지웠으면 다음에 다시 시도한다

  remove.mockClear();
  updatedRows([{ id: 'v1' }]);
  expect(await uploadRecording(upload)).toBe(true);
  expect(remove).not.toHaveBeenCalled();
});

test('밀린 녹음: 진행 중이면 그대로 두고, 끝났거나 지운 진료면 올린 뒤 기기에서 지운다', async () => {
  const pending = async () => JSON.parse((await AsyncStorage.getItem('visit:pendingUploads')) ?? '[]');
  await AsyncStorage.setItem('visit:pendingUploads', JSON.stringify([upload]));

  updatedRows([{ status: 'in_progress' }]);
  await retryPendingUploads('p1');
  expect(mockDelete).not.toHaveBeenCalled();
  expect(await pending()).toEqual([upload]);

  updatedRows([]);
  remove.mockResolvedValueOnce({ error: 'network' });
  await retryPendingUploads('p1');
  expect(mockDelete).not.toHaveBeenCalled();
  expect(await pending()).toEqual([upload]);

  await retryPendingUploads('p1');
  expect(mockDelete).toHaveBeenCalledTimes(1);
  expect(await pending()).toEqual([]);
});

test('로그아웃하면 진료 내용은 지우고 못 올린 문장은 남긴다. 계정을 지우면 그것도 지운다', async () => {
  await AsyncStorage.multiSet([
    ['visit:context:p1', '{}'],
    ['arrival.lastNotified.h1', '1'],
    ['visit:segments:v1', '[]'],
    ['visit:segments:other', '[]'],
    ['visit:pendingUploads', JSON.stringify([upload, { visitId: 'v2', patientId: 'p2' }])],
  ]);
  await clearVisitCache();
  expect(stopArrivalGeofencing).toHaveBeenCalled();
  expect((await AsyncStorage.getAllKeys()).slice().sort()).toEqual([
    'visit:pendingUploads',
    'visit:segments:other',
    'visit:segments:v1',
  ]);

  await eraseVisitData('p1', ['v1']);
  expect(mockDelete).toHaveBeenCalled();
  expect(await AsyncStorage.getItem('visit:segments:v1')).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem('visit:pendingUploads'))!)).toEqual([
    { visitId: 'v2', patientId: 'p2' },
  ]);
});

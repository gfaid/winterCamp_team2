import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import { supabase } from '@/lib/supabase';

import { enablePush, releasePushToken } from '../push';

jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: 'project' } } } },
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[x]' })),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
}));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));

const permissions = (granted: boolean, canAskAgain = true) =>
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as never);
const rpc = jest.mocked(supabase.rpc);
const deleteResult = (error: unknown) =>
  jest.mocked(supabase.from).mockReturnValue({ delete: () => ({ eq: async () => ({ error }) }) } as never);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockResolvedValue({ data: null, error: null } as never);
});

test('허락받지 않았으면 앱을 켤 때 묻지 않고, 토큰도 등록하지 않는다', async () => {
  permissions(false);
  expect(await enablePush(false)).toBe('off');
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();

  permissions(false, false);
  expect(await enablePush(true)).toBe('blocked');
});

test('로그아웃하면 서버의 토큰을 지우고, 못 지우면 기기에서 등록을 푼다', async () => {
  permissions(true);
  expect(await enablePush(false)).toBe('on');
  expect(rpc).toHaveBeenCalledWith('register_push_token', { token: 'ExponentPushToken[x]', platform: 'ios' });

  deleteResult(null);
  await releasePushToken();
  expect(Notifications.unregisterForNotificationsAsync).not.toHaveBeenCalled();

  await enablePush(false);
  deleteResult({ message: 'network' });
  await releasePushToken();
  expect(Notifications.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
  await releasePushToken();
  expect(supabase.from).toHaveBeenCalledTimes(2);
});

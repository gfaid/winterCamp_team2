import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

const TOKEN_KEY = 'push-token';

/**
 * unavailable: 웹이나 에뮬레이터처럼 푸시를 받을 수 없는 곳
 * not_configured: EAS 프로젝트나 FCM/APNs 설정이 없음
 */
export type PushStatus = 'on' | 'off' | 'blocked' | 'unavailable' | 'not_configured';

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

export async function getPushStatus(): Promise<PushStatus> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unavailable';
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (!granted) return canAskAgain ? 'off' : 'blocked';
  return projectId() ? 'on' : 'not_configured';
}

/** 허락받은 휴대폰의 토큰을 서버에 등록한다. `ask`가 참일 때만 허락을 묻는다. */
export async function enablePush(ask: boolean): Promise<PushStatus> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unavailable';
  if (Platform.OS === 'android') {
    // Android 13부터는 채널이 있어야 허락을 묻는 창이 뜬다.
    await Notifications.setNotificationChannelAsync('default', {
      name: 'CareMate 알림',
      importance: AndroidImportance.HIGH,
    });
  }
  if (ask && !(await Notifications.getPermissionsAsync()).granted) {
    await Notifications.requestPermissionsAsync();
  }
  const status = await getPushStatus();
  if (status !== 'on') return status;

  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
  } catch {
    return 'not_configured';
  }
  await unwrap(supabase.rpc('register_push_token', { token, platform: Platform.OS }));
  await AsyncStorage.setItem(TOKEN_KEY, token);
  return 'on';
}

/** 로그아웃하기 전에 부른다. 서버에서 지우지 못하면 기기에서 푸시 등록을 풀어 알림이 오지 않게 한다. */
export async function releasePushToken(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  const { error } = await supabase.from('push_tokens').delete().eq('token', token);
  if (error) await Notifications.unregisterForNotificationsAsync().catch(() => undefined);
  await AsyncStorage.removeItem(TOKEN_KEY);
}

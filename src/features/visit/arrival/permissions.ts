import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { ensureArrivalChannel } from './task';

export type ArrivalPermissions = {
  foreground: boolean;
  background: boolean;
  notifications: boolean;
};

async function readPermissions(): Promise<ArrivalPermissions> {
  const [foreground, background, notifications] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Notifications.getPermissionsAsync(),
  ]);
  return {
    foreground: foreground.granted,
    background: background.granted,
    notifications: notifications.granted,
  };
}

/** '사용 중에' → '항상' → 알림 순서로 묻는다. 거절해도 나머지는 계속 묻는다. */
async function requestPermissions(): Promise<{ blocked: boolean }> {
  const foreground = await Location.requestForegroundPermissionsAsync();
  const background = foreground.granted
    ? await Location.requestBackgroundPermissionsAsync()
    : null;
  // Android 13 이상은 채널이 있어야 알림 허용 창이 뜬다.
  await ensureArrivalChannel();
  const notifications = await Notifications.requestPermissionsAsync();
  const blocked = [foreground, background, notifications].some(
    (p) => p !== null && !p.granted && !p.canAskAgain,
  );
  return { blocked };
}

export function useArrivalPermissions() {
  const supported = Platform.OS !== 'web';
  const [permissions, setPermissions] = useState<ArrivalPermissions | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [asked, setAsked] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const refresh = useCallback(
    () =>
      readPermissions()
        .catch(() => ({ foreground: false, background: false, notifications: false }))
        .then(setPermissions),
    [],
  );

  useEffect(() => {
    if (!supported) return;
    void refresh();
    // 설정 앱에서 바꾸고 돌아온 경우
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [supported, refresh]);

  const request = async () => {
    setRequesting(true);
    try {
      setBlocked((await requestPermissions()).blocked);
    } catch {
      setBlocked(true);
    } finally {
      setAsked(true);
      await refresh();
      setRequesting(false);
    }
  };

  return {
    supported,
    permissions,
    granted:
      !!permissions?.foreground && !!permissions.background && !!permissions.notifications,
    asked,
    blocked,
    requesting,
    request,
    openSettings: () => void Linking.openSettings(),
  };
}

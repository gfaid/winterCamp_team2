import * as Notifications from 'expo-notifications';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** 앱 안의 경로만 허용한다. */
export function pathFromData(data: unknown): string | null {
  const path = (data as { path?: unknown } | null | undefined)?.path;
  return typeof path === 'string' && /^\/(?!\/)/.test(path) ? path : null;
}

/**
 * 임시 구현(0단계): 알림을 누르면 `data.path`로 이동한다. 꺼진 앱이 알림으로 켜진 경우도 처리한다.
 * 파트3이 `src/features/notifications/`에서 로그인 풀림까지 처리하는 구현으로 바꾼다.
 */
export function useNotificationNavigation(ready: boolean): void {
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const { identifier, content } = response.notification.request;
      if (handled.current === identifier) return;
      const path = pathFromData(content.data);
      if (!path) return;
      handled.current = identifier;
      Notifications.clearLastNotificationResponse();
      router.push(path as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [ready, router]);
}

import * as Notifications from 'expo-notifications';
import { type Href, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

import { resumeArrivalAlerts } from '../visit/deviceData';
import { markPathRead, notificationsKey, pathFromData } from './api';
import { createPendingPath } from './pendingPath';
import { enablePush } from './push';

if (Platform.OS !== 'web') {
  // 앱을 보고 있을 때도 알림을 띄운다.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

const pending = createPendingPath();

/**
 * 알림을 누르면 `data.path`로 이동한다. 꺼진 앱이 알림으로 켜진 경우도 처리하고,
 * 로그인이 풀려 있으면 경로를 기억했다가 로그인한 뒤 이동한다.
 */
export function useNotificationSetup(userId: string | null, ready: boolean): void {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const { identifier, content } = response.notification.request;
      pending.add(identifier, pathFromData(content.data));
      Notifications.clearLastNotificationResponse();
      pending.flush();
    };
    open(Notifications.getLastNotificationResponse());
    const opened = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: notificationsKey });
    });
    return () => {
      opened.remove();
      received.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    return pending.connect((path) => {
      router.push(path as Href);
      void markPathRead(path);
    });
  }, [ready, router]);

  useEffect(() => {
    if (!ready || !userId) return;
    // 이미 허락한 휴대폰이면 조용히 토큰을 새로 등록한다. 허락은 설정 화면에서 묻는다.
    enablePush(false).catch(() => undefined);
    resumeArrivalAlerts(userId).catch(() => undefined);

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: notificationsKey });
      void queryClient.invalidateQueries({ queryKey: ['family'] });
    };
    const channel = supabase
      .channel(`account:${userId}`)
      // 연결이 준비되기 전이나 끊긴 동안 온 소식은 전달되지 않으므로, 연결될 때마다 다시 불러온다.
      .on('system', {}, (payload: { status?: string }) => {
        if (payload.status === 'ok') refresh();
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => void queryClient.invalidateQueries({ queryKey: notificationsKey }),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_links' }, () =>
        void queryClient.invalidateQueries({ queryKey: ['family'] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ready, userId]);
}

import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import {
  type AppNotification,
  markAllRead,
  markRead,
  notificationsKey,
  useNotifications,
} from '@/features/notifications/api';
import { errorMessage } from '@/lib/errorMessage';
import { formatDate } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Button, Card, EmptyState, ErrorState, Loading, MIN_TOUCH_HEIGHT, Screen } from '@/ui';

export default function NotificationsScreen() {
  const router = useRouter();
  useRefreshOnFocus(notificationsKey);
  const { data, error, isPending, refetch } = useNotifications();

  if (isPending) return <Loading />;
  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />;
  if (data.length === 0) return <EmptyState title="아직 받은 알림이 없어요" />;

  const open = (item: AppNotification) => {
    if (!item.read) void markRead(item.id);
    if (item.path) router.push(item.path as Href);
  };
  return (
    <Screen>
      {data.some((item) => !item.read) ? (
        <Button
          label="모두 읽음으로 바꾸기"
          variant="secondary"
          onPress={() => void markAllRead().catch(() => undefined)}
        />
      ) : null}
      {data.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`${item.read ? '' : '새 알림. '}${item.body}. ${formatDate(item.createdAt)}`}
          onPress={() => open(item)}
          style={styles.item}
        >
          <Card tone={item.read ? 'default' : 'soft'}>
            <AppText bold={!item.read}>{item.read ? item.body : `새 소식 · ${item.body}`}</AppText>
            <AppText tone="muted">{formatDate(item.createdAt)}</AppText>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ item: { minHeight: MIN_TOUCH_HEIGHT } });

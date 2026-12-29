import { type Href, useRouter } from 'expo-router';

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
import { Button, EmptyState, ErrorState, Loading, Row, Screen, Section } from '@/ui';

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
        <Section>
          <Button
            label="모두 읽음으로 바꾸기"
            variant="secondary"
            onPress={() => void markAllRead().catch(() => undefined)}
          />
        </Section>
      ) : null}
      <Section flush>
        {data.map((item) => (
          <Row
            key={item.id}
            title={item.body}
            badge={item.read ? undefined : '새 소식'}
            over={formatDate(item.createdAt)}
            accessibilityLabel={`${item.read ? '' : '새 알림. '}${item.body}. ${formatDate(item.createdAt)}`}
            onPress={() => open(item)}
          />
        ))}
      </Section>
    </Screen>
  );
}

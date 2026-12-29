import { useQuery } from '@tanstack/react-query';

import { callFunction } from '@/lib/callFunction';
import { unwrap } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

export const notificationsKey = ['notifications'] as const;

export type NotifyType =
  'visit_arrived' | 'summary_ready' | 'question_added' | 'link_request' | 'link_accepted';

export type AppNotification = {
  id: string;
  body: string;
  path: string | null;
  read: boolean;
  createdAt: string;
};

/** 앱 안의 경로만 허용한다. */
export function pathFromData(data: unknown): string | null {
  const path = (data as { path?: unknown } | null | undefined)?.path;
  return typeof path === 'string' && /^\/(?!\/)/.test(path) ? path : null;
}

export function useNotifications() {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: async (): Promise<AppNotification[]> => {
      const rows = await unwrap(
        supabase.from('notifications').select('id, body, data, read_at, created_at')
          .order('created_at', { ascending: false }).limit(50),
      );
      return rows.map((row) => ({
        id: row.id,
        body: row.body,
        path: pathFromData(row.data),
        read: row.read_at !== null,
        createdAt: row.created_at,
      }));
    },
  });
}

const now = () => new Date().toISOString();
const refresh = () => queryClient.invalidateQueries({ queryKey: notificationsKey });

export async function markRead(id: string): Promise<void> {
  await supabase.from('notifications').update({ read_at: now() }).eq('id', id);
  await refresh();
}

export async function markAllRead(): Promise<void> {
  await unwrap(supabase.from('notifications').update({ read_at: now() }).is('read_at', null));
  await refresh();
}

/** 푸시를 눌러 열었을 때, 같은 곳을 가리키는 알림을 읽음으로 바꾼다. */
export async function markPathRead(path: string): Promise<void> {
  await supabase.from('notifications').update({ read_at: now() }).is('read_at', null).eq('data->>path', path);
  await refresh();
}

/** 상대에게 알린다. 알림이 실패해도 원래 하던 일은 이미 끝났으므로 오류를 내지 않는다. */
export async function notify(
  type: NotifyType,
  ids: { visitId?: string; linkId?: string; questionId?: string },
): Promise<void> {
  await callFunction<{ sent: number }>('notify', { type, ...ids }).catch(() => undefined);
}

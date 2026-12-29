import { useMutation, useQuery } from '@tanstack/react-query';

import { useSession } from '@/contracts';
import { unwrap } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { demoDb } from '@b/lib/db';

export type Post = {
  id: string;
  authorId: string;
  kind: 'notice' | 'chat';
  body: string;
  createdAt: string;
};
export const postsKey = ['familyPosts'] as const;
const refresh = () => queryClient.invalidateQueries({ queryKey: postsKey });
const LIMIT = 100;

/** 가족 플랜의 공지와 대화. 오래된 것부터 */
export function usePosts() {
  const { userId } = useSession();
  return useQuery({
    queryKey: [...postsKey, userId],
    enabled: userId !== null,
    refetchInterval: 10_000,
    queryFn: async (): Promise<Post[]> => {
      const rows = await unwrap(
        demoDb
          .from('family_posts')
          .select('id, author_id, kind, body, created_at')
          .order('created_at', { ascending: false })
          .limit(LIMIT),
      );
      return rows
        .map((row) => ({
          id: row.id,
          authorId: row.author_id,
          kind: row.kind,
          body: row.body,
          createdAt: row.created_at,
        }))
        .reverse();
    },
  });
}

export function useSendPost() {
  return useMutation({
    mutationFn: async (post: { kind: Post['kind']; body: string }) => {
      await unwrap(demoDb.from('family_posts').insert(post));
    },
    onSettled: refresh,
  });
}

export function useDeletePost() {
  return useMutation({
    mutationFn: async (id: string) => {
      await unwrap(demoDb.from('family_posts').delete().eq('id', id));
    },
    onSettled: refresh,
  });
}

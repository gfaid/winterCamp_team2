import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import type { Session } from '@/contracts/types';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

import { type Account, accountKey, loadAccount } from './account';

// 화면마다 따로 구독하지 않도록 로그인 상태를 한 곳에서 관리한다.
type AuthState = { userId: string | null; loading: boolean };

let state: AuthState = { userId: null, loading: true };
const listeners = new Set<() => void>();

let watching = false;

// 처음 쓸 때 한 번만 연결한다. 이 파일을 불러오기만 해서는 아무 일도 하지 않는다.
function watchAuth() {
  if (watching) return;
  watching = true;
  supabase.auth.onAuthStateChange((_event, session) => {
    const userId = session?.user.id ?? null;
    if (!state.loading && state.userId === userId) return;
    // 계정이 바뀌면 이전 사람의 데이터가 화면에 남지 않게 한다.
    if (state.userId !== null) queryClient.clear();
    state = { userId, loading: false };
    listeners.forEach((listener) => listener());
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  watchAuth();
  return () => {
    listeners.delete(listener);
  };
};
const getState = () => state;

function useAccountQuery(userId: string | null) {
  return useQuery({
    queryKey: accountKey(userId),
    queryFn: () => loadAccount(userId!),
    enabled: userId !== null,
    networkMode: 'always',
  });
}

/** 계약 5절의 useSession(). */
export function useSession(): Session {
  const { userId, loading } = useSyncExternalStore(subscribe, getState, getState);
  const account = useAccountQuery(userId);
  return {
    userId,
    displayName: account.data?.displayName ?? '',
    loading: loading || (userId !== null && account.isPending),
  };
}

export type AccountStatus = 'loading' | 'signedOut' | 'onboarding' | 'ready' | 'error';

/** 어느 화면으로 보낼지 정한다. */
export function useAccountStatus(): {
  status: AccountStatus;
  userId: string | null;
  account: Account | undefined;
  retry: () => void;
} {
  const { userId, loading } = useSyncExternalStore(subscribe, getState, getState);
  const query = useAccountQuery(userId);
  const status: AccountStatus = loading
    ? 'loading'
    : userId === null
      ? 'signedOut'
      : query.data
        ? query.data.onboarded
          ? 'ready'
          : 'onboarding'
        : query.isError
          ? 'error'
          : 'loading';
  return { status, userId, account: query.data, retry: () => void query.refetch() };
}

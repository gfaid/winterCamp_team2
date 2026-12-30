// 보호자가 피보호자의 프로필로 잠시 넘어갔다가 돌아오는 일.
// 넘어가 있는 동안 로그인한 사람은 피보호자이고, 토큰에는 실제로 쓰는 보호자가 남는다 (server/profile.js).
import type { Session } from '@supabase/supabase-js';
import type { Href } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { accountKey, loadAccount } from '@/features/account/account';
import { signIn } from '@/features/account/auth';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

type Visiting = { wardId: string; wardName: string; own: Session };
type State = {
  /** 넘어가 있는 피보호자. 내 프로필이면 null */
  visiting: Visiting | null;
  /** 바꾸는 중. 화면을 덮어 앞사람의 내용이 보이지 않게 한다. */
  switching: boolean;
};

let state: State = { visiting: null, switching: false };
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useProfile = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
export const useVisiting = () => useProfile().visiting;

/** 화면을 가리는 동안 새 사람의 계정까지 읽어, 화면이 처음부터 다시 그려지지 않게 한다. */
async function enter(session: Session) {
  const { error } = await supabase.auth.setSession(session);
  if (error) throw error;
  const { id } = session.user;
  await queryClient.ensureQueryData({ queryKey: accountKey(id), queryFn: () => loadAccount(id) });
}

/** 성공하면 true. 그사이 보호자가 바뀌어 들어갈 수 없으면 false */
export async function openProfile(ward: { id: string; name: string }): Promise<boolean> {
  if (state.switching || state.visiting) return false;
  set({ visiting: null, switching: true });
  let own: Session | null = null;
  try {
    own = (await supabase.auth.getSession()).data.session;
    const { data } = await supabase.functions.invoke<{ session: Session | null }>('act-as', {
      body: { wardId: ward.id },
    });
    if (!own || !data?.session) {
      set({ visiting: null, switching: false });
      return false;
    }
    set({ visiting: { wardId: ward.id, wardName: ward.name, own }, switching: true });
    await enter(data.session);
    set({ ...state, switching: false });
    return true;
  } catch {
    if (own) await enter(own).catch(() => undefined);
    set({ visiting: null, switching: false });
    return false;
  }
}

/** 내 프로필로 돌아온다. */
export async function closeProfile(): Promise<void> {
  const { visiting } = state;
  if (!visiting) return;
  set({ visiting: null, switching: true });
  // 돌아오지 못하면 남의 프로필에 머물지 않도록 로그아웃한다.
  await enter(visiting.own).catch(() => supabase.auth.signOut({ scope: 'local' }));
  set({ visiting: null, switching: false });
}

/** 데모에서 다른 사람의 휴대폰을 집어 든 것처럼, 그 사람으로 로그인한다. */
export async function openPhoneOf(email: string, password: string): Promise<boolean> {
  set({ visiting: null, switching: true });
  try {
    if (await signIn(email, password)) return false;
    const { data } = await supabase.auth.getSession();
    if (data.session) await enter(data.session);
    return true;
  } catch {
    return false;
  } finally {
    set({ visiting: null, switching: false });
  }
}

/** 피보호자 프로필에서는 탭도 그 프로필의 탭으로 간다. */
export const tabHref = (href: Href): Href =>
  state.visiting && typeof href === 'string' && href.startsWith('/my-')
    ? (`/ward${href}` as Href)
    : href;

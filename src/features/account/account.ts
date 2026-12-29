import AsyncStorage from '@react-native-async-storage/async-storage';

import { unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

export type Account = {
  displayName: string;
  isMinor: boolean;
  /** 필수 동의를 마쳤는지 */
  onboarded: boolean;
  healthProfileConsent: boolean;
};

export type ConsentRow = { kind: string; granted: boolean };

/** 최신순 이력에서 항목별 현재 상태를 읽는다. */
export function currentConsents(rows: ConsentRow[]): Record<string, boolean> {
  const current: Record<string, boolean> = {};
  for (const row of rows) current[row.kind] ??= row.granted;
  return current;
}

const cacheKey = (userId: string) => `account:${userId}`;

export const accountKey = (userId: string | null) => ['account', userId] as const;

/** 인터넷이 끊겨도 진료를 시작할 수 있게, 가입을 마친 계정은 기기에 저장한 값으로 연다. */
export async function loadAccount(userId: string): Promise<Account> {
  try {
    const [profile, consents] = await Promise.all([
      unwrap(supabase.from('profiles').select('display_name, is_minor').eq('id', userId).single()),
      unwrap(
        supabase.from('user_consents').select('kind, granted').eq('user_id', userId)
          .order('decided_at', { ascending: false }),
      ),
    ]);
    const current = currentConsents(consents);
    const account: Account = {
      displayName: profile.display_name,
      isMinor: profile.is_minor,
      onboarded: !!current.privacy && !!current.health_record,
      healthProfileConsent: !!current.health_profile,
    };
    if (account.onboarded) await AsyncStorage.setItem(cacheKey(userId), JSON.stringify(account));
    return account;
  } catch (error) {
    const cached = await AsyncStorage.getItem(cacheKey(userId));
    if (cached) return JSON.parse(cached) as Account;
    throw error;
  }
}

export const forgetAccount = (userId: string) => AsyncStorage.removeItem(cacheKey(userId));

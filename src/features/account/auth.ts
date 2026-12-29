import { NETWORK_MESSAGE } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

import { releasePushToken } from '../notifications/push';
import { clearVisitCache } from '../visit/deviceData';
import { forgetAccount } from './account';

export const MIN_PASSWORD = 8;

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: '이메일이나 비밀번호가 맞지 않아요.',
  email_not_confirmed: '메일함에서 가입 확인을 먼저 해 주세요.',
  user_already_exists: '이미 가입한 이메일이에요. 로그인해 주세요.',
  email_exists: '이미 가입한 이메일이에요. 로그인해 주세요.',
  weak_password: '비밀번호가 너무 쉬워요. 더 길게 적어 주세요.',
  email_address_invalid: '이메일 주소를 다시 확인해 주세요.',
  validation_failed: '이메일 주소를 다시 확인해 주세요.',
  over_request_rate_limit: '너무 여러 번 시도했어요. 잠시 후 다시 해 주세요.',
  over_email_send_rate_limit: '너무 여러 번 시도했어요. 잠시 후 다시 해 주세요.',
};

export function authMessage(error: { code?: string; name?: string }): string {
  if (error.name === 'AuthRetryableFetchError') return NETWORK_MESSAGE;
  return AUTH_MESSAGES[error.code ?? ''] ?? '처리하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

/** 성공하면 null, 실패하면 보여 줄 말을 돌려준다. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? authMessage(error) : null;
}

export async function signUp(
  email: string,
  password: string,
): Promise<{ error: string } | { confirmEmail: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) return { error: authMessage(error) };
  // 이메일 확인을 켠 서버에서는 확인 전까지 세션이 없다.
  return { confirmEmail: data.session === null };
}

/** 이 휴대폰에서 알림과 도착 감시를 끄고, 남은 진료 내용을 지운 뒤 로그아웃한다. */
export async function signOut(userId: string): Promise<void> {
  await releasePushToken();
  await clearVisitCache().catch(() => undefined);
  await forgetAccount(userId);
  await supabase.auth.signOut({ scope: 'local' });
}

import { FunctionCallError } from './callFunction';

const MESSAGES: Record<string, string> = {
  not_authenticated: '다시 로그인해 주세요.',
  invalid_name: '이름을 1자에서 30자 사이로 적어 주세요.',
  required_consent_missing: '필수 항목에 동의해 주세요.',
  invalid_max_members: '인원은 2명에서 4명까지 정할 수 있어요.',
  already_subscribed: '이미 가족 플랜에 들어가 있어요.',
  not_owner: '플랜을 만든 사람만 할 수 있어요.',
  below_current_members: '지금 있는 사람 수보다 적게 정할 수 없어요.',
  subscription_full: '자리가 모두 찼어요. 플랜을 만든 분에게 인원을 늘려 달라고 해 주세요.',
  invite_invalid: '초대 코드가 맞지 않아요. 다시 확인해 주세요.',
  invite_used: '이미 쓴 초대 코드예요. 새 코드를 받아 주세요.',
  invite_expired: '기한이 지난 초대 코드예요. 새 코드를 받아 주세요.',
  not_a_member: '가족 플랜에 들어 있지 않아요.',
  owner_has_members: '먼저 다른 가족을 플랜에서 내보내 주세요.',
  cannot_remove_owner: '플랜을 만든 사람은 내보낼 수 없어요.',
  not_same_subscription: '같은 가족 플랜에 있는 사람과만 연결할 수 있어요.',
  link_exists: '이미 연결했거나 답을 기다리고 있어요.',
  link_not_found: '연결을 찾을 수 없어요.',
  link_not_pending: '이미 답한 요청이에요.',
  guardian_confirmation_required: '법정대리인 확인이 필요해요.',
};

export const NETWORK_MESSAGE = '인터넷 연결을 확인하고 다시 시도해 주세요.';

/** 서버 오류 코드를 쉬운 말로 바꾼다. 모르는 오류의 원문은 화면에 보이지 않는다. */
export function errorMessage(error: unknown): string {
  if (error instanceof FunctionCallError) return MESSAGES[error.code] ?? error.message;
  const message = (error as { message?: unknown } | null)?.message;
  if (typeof message !== 'string') return NETWORK_MESSAGE;
  if (MESSAGES[message]) return MESSAGES[message];
  return /fetch|network/i.test(message)
    ? NETWORK_MESSAGE
    : '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

/** Supabase 결과에서 데이터만 꺼내고, 실패하면 예외로 바꾼다. */
export async function unwrap<R extends { data: unknown; error: { message: string } | null }>(
  query: PromiseLike<R>,
): Promise<Extract<R, { error: null }>['data']> {
  const { data, error } = await query;
  if (error) throw error;
  return data as Extract<R, { error: null }>['data'];
}

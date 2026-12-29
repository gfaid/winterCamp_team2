import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

export class FunctionCallError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** HTTP 상태. 서버에 닿지 못했으면 null */
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'FunctionCallError';
  }
}

/** Edge Function을 로그인 JWT와 함께 POST로 부르고, 계약의 오류 형식을 예외로 바꾼다. */
export async function callFunction<T>(
  name: string,
  body: Record<string, unknown>,
  options: { signal?: AbortSignal } = {},
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body, signal: options.signal });
  if (!error) return data as T;
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const parsed = (await response.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throw new FunctionCallError(
      parsed?.error?.code ?? 'http_error',
      parsed?.error?.message ?? '요청을 처리하지 못했어요',
      response.status,
    );
  }
  throw new FunctionCallError('network', '인터넷 연결을 확인해 주세요', null);
}

// B 단계: 약 표만 남긴 사진과 글자를 Supabase 함수로 보내 Claude의 분석을 받는다. 키는 서버에만 있다.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import type { Analyzer } from '@/core/types';

import { supabase } from './supabase';

const answer = z.object({
  medicines: z.array(
    z.object({
      name: z.string().min(1),
      dosage: z.string(),
      timesPerDay: z.number().nullable(),
      days: z.number().nullable(),
      instruction: z.string(),
      rowIds: z.array(z.number()),
      uncertain: z.boolean(),
    }),
  ),
});

/** message는 사용자에게 보여도 되는 말이다. */
export class AnalyzerError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'AnalyzerError';
  }
}

/** 보통 7초 안에 끝난다. 이보다 길면 다시 시도하게 한다. */
const TIMEOUT_MS = 60_000;

export const analyzer: Analyzer = {
  async analyze(rows, image) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    const { data, error } = await supabase.functions
      .invoke('analyze-prescription', { body: { rows, image }, signal: abort.signal })
      .finally(() => clearTimeout(timer));
    if (error instanceof FunctionsHttpError) {
      const response = error.context as Response;
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new AnalyzerError(
        body?.error?.message ?? '글자를 정리하지 못했어요. 잠시 후 다시 시도해 주세요.',
        response.status,
      );
    }
    if (error) throw new AnalyzerError('인터넷 연결을 확인하고 다시 시도해 주세요.', null);
    const parsed = answer.safeParse(data);
    if (!parsed.success) {
      throw new AnalyzerError('글자를 정리하지 못했어요. 잠시 후 다시 시도해 주세요.', null);
    }
    return parsed.data.medicines;
  },
};

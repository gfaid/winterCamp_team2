// 공통 callLLM()을 요약 흐름에 연결한다.
import { callLLM, LLMError } from "../_shared/llm.ts";
import { llmOutputSchema } from "./schema.ts";

export async function askSummaryLlm(
  system: string,
  user: string,
  options: { fetch?: typeof fetch } = {},
): Promise<unknown> {
  try {
    // 백그라운드 작업은 150초(무료 요금제)를 넘길 수 없어 호출당 30초로 제한한다.
    return await callLLM({ system, user, schema: llmOutputSchema, timeoutMs: 30_000 }, options);
  } catch (error) {
    // 형식 오류만 "다시 시도"로 넘기고, 통신 오류 등은 바로 실패 처리한다.
    if (error instanceof LLMError && error.reason === "invalid_output") return null;
    throw error;
  }
}

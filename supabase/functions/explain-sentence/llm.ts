// 공통 callLLM()을 설명 흐름에 연결한다.
import { callLLM, LLMError } from "../_shared/llm.ts";
import { explanationSchema } from "./schema.ts";

export async function askExplainLlm(system: string, user: string): Promise<unknown> {
  try {
    // 사용자가 화면에서 기다리므로 빠르게(low) 처리한다.
    return await callLLM({
      system,
      user,
      schema: explanationSchema,
      effort: "low",
      timeoutMs: 30_000,
    });
  } catch (error) {
    if (error instanceof LLMError && error.reason === "invalid_output") return null;
    throw error;
  }
}

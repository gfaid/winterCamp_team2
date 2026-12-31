// 공통 callLLM()을 처방전 분석에 연결한다.
import { callLLM, LLMError } from "../_shared/llm.ts";
import { llmOutputSchema, type Photo } from "./schema.ts";

export async function askAnalyzeLlm(
  system: string,
  user: string,
  image?: Photo,
): Promise<unknown> {
  try {
    // 사용자가 화면에서 기다리므로 빠르게(low) 처리한다.
    return await callLLM({
      system,
      user,
      image,
      schema: llmOutputSchema,
      effort: "low",
      timeoutMs: 30_000,
    });
  } catch (error) {
    if (error instanceof LLMError && error.reason === "invalid_output") return null;
    throw error;
  }
}

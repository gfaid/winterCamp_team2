// 요약의 전체 흐름: 자료 확인 → LLM 호출 → 형식 검사(1회 재시도) → 근거 검사
// DB를 읽고 쓰는 부분은 repository.ts, 연결은 index.ts에 있습니다.
import { type LlmOutput, llmOutputSchema, type Material, type SummaryResult } from "./schema.ts";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt.ts";
import { hasMaterial } from "./sources.ts";
import { validateSummary } from "./validate.ts";

// JSON 글자 또는 이미 객체가 된 답을 돌려줍니다. 실제 연결은 llm.ts에 있습니다.
export type AskLlm = (system: string, user: string) => Promise<unknown>;

export const EMPTY_SENTENCE = "기록된 내용이 없어요";
const MAX_TRIES = 2; // 처음 1번 + 재시도 1번

export class SummaryFormatError extends Error {}

/** 글자로 온 답은 JSON으로 바꿉니다. JSON이 아니면 null. */
function toJson(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
}

/** 답의 형식을 검사합니다. 틀리면 null. */
export function parseLlmOutput(raw: unknown): LlmOutput | null {
  const parsed = llmOutputSchema.safeParse(toJson(raw));
  return parsed.success ? parsed.data : null;
}

function emptyResult(): SummaryResult {
  return {
    sentences: [{ ord: 1, text: EMPTY_SENTENCE, segment_seqs: [], start_ms: null, end_ms: null }],
    summary: {
      symptoms: [],
      findings: [],
      tests: [],
      precautions: [],
      lifestyle: [],
      next_visit_date: null,
    },
    medications: [],
  };
}

export async function summarize(material: Material, askLlm: AskLlm): Promise<SummaryResult> {
  if (!hasMaterial(material)) return emptyResult(); // 자료가 없으면 LLM을 부르지 않음

  const user = buildUserPrompt(material);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const output = parseLlmOutput(await askLlm(SYSTEM_PROMPT, user));
    if (!output) continue;

    const result = validateSummary(output, material);
    // 자료는 있는데 남은 문장이 없으면 성공으로 저장하지 않고 다시 시도합니다.
    if (result.sentences.length > 0) return result;
  }
  // 오류 메시지에 대화나 LLM 답변을 넣지 않습니다. (로그에 남으면 안 됨)
  throw new SummaryFormatError("요약 결과를 사용할 수 없습니다.");
}

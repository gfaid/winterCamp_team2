// 약 목록 만들기: 개인정보 가리기 → LLM(형식이 틀리면 한 번만 재시도) → 행과 대조
import { maskPersonalInfo } from "./mask.ts";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt.ts";
import { type FoundMedicine, llmOutputSchema, type Row } from "./schema.ts";
import { validateMedicines } from "./validate.ts";

export type AskLlm = (system: string, user: string) => Promise<unknown>;

export class AnalysisError extends Error {}

export async function analyze(input: Row[], askLlm: AskLlm): Promise<FoundMedicine[]> {
  const rows = input
    .map(({ id, text }) => ({ id, text: maskPersonalInfo(text).trim() }))
    .filter(({ text }) => text !== "");
  // 읽힌 글자가 없으면 LLM을 부르지 않는다.
  if (rows.length === 0) return [];

  const user = buildUserPrompt(rows);
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = llmOutputSchema.safeParse(await askLlm(SYSTEM_PROMPT, user));
    if (parsed.success) return validateMedicines(parsed.data, rows);
  }
  throw new AnalysisError("약 목록을 사용할 수 없습니다.");
}

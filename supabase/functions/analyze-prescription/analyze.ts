// 약 목록 만들기: 개인정보 가리기 → LLM(형식이 틀리면 한 번만 재시도) → 행과 대조
import { maskPersonalInfo } from "./mask.ts";
import { buildPhotoPrompt, buildUserPrompt, PHOTO_SYSTEM_PROMPT, SYSTEM_PROMPT } from "./prompt.ts";
import { type FoundMedicine, llmOutputSchema, type Photo, type Row } from "./schema.ts";
import { validateMedicines, validatePhotoMedicines } from "./validate.ts";

export type AskLlm = (system: string, user: string, image?: Photo) => Promise<unknown>;

export class AnalysisError extends Error {}

export async function analyze(
  input: Row[],
  askLlm: AskLlm,
  image?: Photo,
): Promise<FoundMedicine[]> {
  const rows = input
    .map(({ id, text }) => ({ id, text: maskPersonalInfo(text).trim() }))
    .filter(({ text }) => text !== "");
  // 읽힌 글자가 없으면 사진이 있어도 LLM을 부르지 않는다. 약 표를 찾지 못했다는 뜻이다.
  if (rows.length === 0) return [];

  const system = image ? PHOTO_SYSTEM_PROMPT : SYSTEM_PROMPT;
  const user = image ? buildPhotoPrompt(rows) : buildUserPrompt(rows);
  const validate = image ? validatePhotoMedicines : validateMedicines;
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = llmOutputSchema.safeParse(await askLlm(system, user, image));
    if (parsed.success) return validate(parsed.data, rows);
  }
  throw new AnalysisError("약 목록을 사용할 수 없습니다.");
}

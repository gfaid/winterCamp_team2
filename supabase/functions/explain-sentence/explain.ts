// 설명 만들기: 자료 확인 → LLM → 검사(한 번만 재시도)
import { hasUnknownNumber, quotesConversation } from "./check.ts";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt.ts";
import { type Context, explanationSchema } from "./schema.ts";

export type AskLlm = (system: string, user: string) => Promise<unknown>;

export const ASK_DOCTOR = "더 궁금한 점은 다음 진료 때 물어보세요.";
export const NO_SOURCE = `설명할 진료 기록이 없어요. ${ASK_DOCTOR}`;

export class ExplanationError extends Error {}

export async function explain(context: Context, askLlm: AskLlm): Promise<string> {
  // 근거가 하나도 없으면 LLM을 부르지 않는다.
  if (context.conversation.length === 0 && context.memos.length === 0) return NO_SOURCE;

  const user = buildUserPrompt(context);
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = explanationSchema.safeParse(await askLlm(SYSTEM_PROMPT, user));
    if (!parsed.success) continue;

    const { explanation, needsAskDoctor } = parsed.data;
    if (hasUnknownNumber(explanation, context)) continue;
    if (quotesConversation(explanation, context)) continue;
    return needsAskDoctor ? `${explanation} ${ASK_DOCTOR}` : explanation;
  }
  throw new ExplanationError("설명을 사용할 수 없습니다.");
}

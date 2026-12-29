// 쉬운 설명에서 LLM이 돌려줘야 하는 모양
import { z } from "zod";

export const explanationSchema = z.object({
  explanation: z.string().trim().min(1),
  /** 궁금할 만한 점을 의사가 말하지 않았으면 true → "다음 진료 때 물어보기" 안내를 붙인다 */
  needsAskDoctor: z.boolean(),
});

/** 설명에 필요한 근거만 모은 것 */
export type Context = {
  sentence: string;
  conversation: { speaker: string; text: string }[]; // 근거 대화와 앞뒤 대화
  memos: string[]; // 직접 쓴 메모와 질문 답변
};

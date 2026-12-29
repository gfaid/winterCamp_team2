// 요약 기능에서 쓰는 데이터의 "모양"을 정의합니다.
// Zod 스키마 하나로 실행 중 검사와 TypeScript 타입을 함께 만듭니다.
import { z } from "zod";

// ───────── 입력: 진료에서 모은 자료 ─────────

/** 받아쓴 대화 한 조각 (transcript_segments 테이블의 한 줄) */
export const segmentSchema = z.object({
  seq: z.number().int(),
  speaker: z.enum(["doctor", "patient", "unknown"]),
  text: z.string(),
  start_ms: z.number().int(),
  end_ms: z.number().int(),
});

/** 요약에 필요한 자료 전체 */
export const materialSchema = z.object({
  visitDate: z.iso.date(), // 진료일 "YYYY-MM-DD"
  segments: z.array(segmentSchema), // 녹음을 거절하면 빈 배열
  manualNote: z.string(), // 직접 쓴 메모
  askedQuestions: z.array(z.object({ text: z.string(), answerNote: z.string() })),
});

export type Segment = z.infer<typeof segmentSchema>;
export type Material = z.infer<typeof materialSchema>;

// ───────── 출력: LLM이 돌려줘야 하는 JSON ─────────

// 모든 항목에 붙는 "근거". 대화 번호 또는 메모 id("note", "q1", "q2" ...)
const evidence = {
  segment_seqs: z.array(z.number().int()),
  memo_ids: z.array(z.string()),
};

const textItem = z.object({ text: z.string().trim().min(1), ...evidence });

// 날짜는 LLM이 계산하지 않습니다. 들은 표현만 구조로 옮기고 계산은 코드가 합니다.
export const whenSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("date"), // "4월 3일에 오세요"
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
  }),
  z.object({
    type: z.literal("after"), // "3개월 뒤에 오세요"
    amount: z.number().int().positive(),
    unit: z.enum(["day", "week", "month"]),
  }),
  z.object({ type: z.literal("unclear") }), // "다음 달쯤", "2~3주 뒤"
]);

export const llmOutputSchema = z.object({
  sentences: z.array(textItem),
  symptoms: z.array(textItem),
  findings: z.array(textItem),
  tests: z.array(textItem),
  precautions: z.array(textItem),
  lifestyle: z.array(textItem),
  medications: z.array(z.object({
    name: z.string().trim().min(1),
    dosage: z.string(),
    instruction: z.string(),
    ...evidence,
  })),
  nextVisit: z.object({ when: whenSchema, ...evidence }).nullable(),
});

export type LlmOutput = z.infer<typeof llmOutputSchema>;
export type When = z.infer<typeof whenSchema>;

// ───────── 결과: 서버 검사까지 끝난 요약 (DB에 저장할 값) ─────────

export type SummarySentence = {
  ord: number;
  text: string;
  segment_seqs: number[];
  start_ms: number | null; // 메모가 근거면 녹음 구간이 없으므로 null
  end_ms: number | null;
};

export type SummaryResult = {
  sentences: SummarySentence[];
  summary: {
    symptoms: string[];
    findings: string[];
    tests: string[];
    precautions: string[];
    lifestyle: string[];
    next_visit_date: string | null;
  };
  medications: { name: string; dosage: string; instruction: string; confirmed: false }[];
};

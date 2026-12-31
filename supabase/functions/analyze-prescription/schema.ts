// 처방전 분석에서 쓰는 데이터의 모양
import { z } from "zod";

// ───────── 입력: 휴대폰이 읽은 글자 ─────────

export const requestSchema = z.object({
  rows: z.array(z.object({ id: z.number().int(), text: z.string().max(300) })).min(1).max(150)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length),
});

export type Row = z.infer<typeof requestSchema>["rows"][number];

// ───────── 출력: 약 목록 (앱의 FoundMedicine과 같은 모양) ─────────

// 범위나 빈 이름은 validate.ts가 약별로 거른다. 여기서 막으면 답 전체가 버려진다.
export const llmOutputSchema = z.object({
  medicines: z.array(z.object({
    name: z.string(),
    dosage: z.string(), // 한 번에 먹는 양 "1정"
    timesPerDay: z.number().nullable(),
    days: z.number().nullable(),
    instruction: z.string(), // 먹는 방법 "식후 30분"
    rowIds: z.array(z.number()), // 근거가 된 행
    uncertain: z.boolean(), // 이름의 글자가 확실하지 않음
  })),
});

export type LlmOutput = z.infer<typeof llmOutputSchema>;
export type FoundMedicine = LlmOutput["medicines"][number];

// 약봉투, 처방전 사진 분석에서 쓰는 데이터의 모양
import { z } from "zod";

/** base64 글자 수. 긴 변 2000px JPEG는 보통 100만 자가 안 된다. */
export const MAX_IMAGE_LENGTH = 5_000_000;

export const requestSchema = z.object({
  // 휴대폰이 개인정보를 검게 칠한 사진. JPEG는 base64로 "/9j/"로 시작한다.
  image: z.object({
    mediaType: z.literal("image/jpeg"),
    data: z.string().max(MAX_IMAGE_LENGTH).regex(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/),
  }),
  // 봉투 위쪽의 공통 용법. 그 자리는 이름과 함께 가려지므로 정해진 모양의 글자만 따로 받는다.
  usage: z.string().max(60).regex(/^(?:\d+(?:일|회|일분|분)|식사|식|후|전|직후|직전|[ ,])*$/)
    .optional(),
});

export type PhotoRequest = z.infer<typeof requestSchema>;
export type Photo = PhotoRequest["image"];

// 범위나 빈 이름은 analyze.ts가 약별로 거른다. 여기서 막으면 답 전체가 버려진다.
export const llmOutputSchema = z.object({
  medicines: z.array(z.object({
    name: z.string(),
    dosage: z.string(), // 한 번에 먹는 양 "1정"
    timesPerDay: z.number().nullable(),
    days: z.number().nullable(),
    instruction: z.string(), // 먹는 방법 "식후 30분"
    uncertain: z.boolean(), // 이름의 글자가 확실하지 않음
  })),
  unreadable: z.number(), // 있는 것은 보이지만 이름을 전혀 읽지 못한 약의 수
});

export type PhotoAnalysis = z.infer<typeof llmOutputSchema>;

// 요약 문장 하나를 설명하는 데 필요한 자료만 골라낸다.
import type { Material } from "../summarize-visit/schema.ts";
import { buildMemos } from "../summarize-visit/sources.ts";
import type { Context } from "./schema.ts";

const NEARBY = 2; // 근거 대화의 앞뒤로 몇 개까지 볼지

const SPEAKERS = { doctor: "의사", patient: "환자", unknown: "모름" };

export function buildContext(
  sentence: { text: string; segment_seqs: number[] },
  material: Material,
): Context {
  const near = (seq: number) => sentence.segment_seqs.some((s) => Math.abs(s - seq) <= NEARBY);
  const conversation = material.segments
    .filter((s) => near(s.seq))
    .map((s) => ({ speaker: SPEAKERS[s.speaker], text: s.text }));

  return {
    sentence: sentence.text,
    conversation,
    // 대화 근거가 없는 문장은 메모에서 나온 것이다.
    memos: conversation.length > 0 ? [] : [...buildMemos(material).values()],
  };
}

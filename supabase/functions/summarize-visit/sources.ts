// LLM 답변의 "근거"가 실제 자료에 있는지 확인하는 도구 모음입니다.
import type { Material, Segment } from "./schema.ts";

export type Evidence = { segment_seqs: number[]; memo_ids: string[] };

/** 메모와 질문 답변에 id를 붙입니다. 비어 있는 것은 뺍니다. */
export function buildMemos(material: Material): Map<string, string> {
  const memos = new Map<string, string>();
  if (material.manualNote.trim()) memos.set("note", material.manualNote.trim());

  material.askedQuestions.forEach((q, i) => {
    // 답변 메모가 없는 질문은 "의사가 말한 내용"이 없으므로 근거가 아닙니다.
    if (q.answerNote.trim()) memos.set(`q${i + 1}`, `질문: ${q.text} / 답변 메모: ${q.answerNote}`);
  });
  return memos;
}

/** 녹음을 거절했으면 대화 조각이 있어도 쓰지 않도록, 저장 코드에서 빈 배열을 넘겨야 합니다. */
export function hasMaterial(material: Material): boolean {
  return material.segments.some((s) => s.text.trim()) || buildMemos(material).size > 0;
}

export type Grounding = {
  seqs: number[]; // 실제로 있는 대화 번호만
  segments: Segment[];
  sourceText: string; // 근거 원문을 이어 붙인 글
};

/** 실제로 있는 근거만 남깁니다. 하나도 없으면 null (그 항목은 버립니다). */
export function ground(item: Evidence, material: Material): Grounding | null {
  const memos = buildMemos(material);
  const wanted = new Set(item.segment_seqs);
  const segments = material.segments
    .filter((s) => wanted.has(s.seq))
    .sort((a, b) => a.seq - b.seq);
  const memoTexts = item.memo_ids.flatMap((id) => memos.get(id) ?? []);

  if (segments.length === 0 && memoTexts.length === 0) return null;

  return {
    seqs: segments.map((s) => s.seq),
    segments,
    sourceText: [...segments.map((s) => s.text), ...memoTexts].join(" "),
  };
}

// 형식 검사를 통과한 LLM 답변에서 "자료에 없는 내용"을 걸러 냅니다.
import type { LlmOutput, Material, SummaryResult } from "./schema.ts";
import { ground } from "./sources.ts";
import { resolveNextVisit } from "./nextVisit.ts";

const MAX_SENTENCES = 7;

const squash = (s: string) => s.replace(/\s/g, "");

/** 용량·복용법에 나온 숫자가 근거 원문에 없으면 빈 값으로 바꿉니다. */
function keepIfNumbersSpoken(value: string, sourceText: string): string {
  const spoken = new Set(sourceText.match(/\d+(\.\d+)?/g) ?? []);
  const used = value.match(/\d+(\.\d+)?/g) ?? [];
  return used.every((n) => spoken.has(n)) ? value.trim() : "";
}

/** 근거가 있는 항목의 글만 남깁니다. */
function groundedTexts(items: LlmOutput["symptoms"], material: Material): string[] {
  return items.filter((item) => ground(item, material)).map((item) => item.text);
}

function buildSentences(output: LlmOutput, material: Material): SummaryResult["sentences"] {
  const grounded = output.sentences.flatMap((item) => {
    const found = ground(item, material);
    return found ? [{ text: item.text, found }] : [];
  });

  return grounded.slice(0, MAX_SENTENCES).map(({ text, found }, i) => {
    const { seqs, segments } = found;
    return {
      ord: i + 1,
      text,
      segment_seqs: seqs,
      start_ms: segments.length ? Math.min(...segments.map((s) => s.start_ms)) : null,
      end_ms: segments.length ? Math.max(...segments.map((s) => s.end_ms)) : null,
    };
  });
}

function buildMedications(output: LlmOutput, material: Material): SummaryResult["medications"] {
  return output.medications.flatMap((med) => {
    const found = ground(med, material);
    // 약 이름은 근거 원문에 들린 그대로 있어야 합니다. (추측해 고친 이름은 버림)
    if (!found || !squash(found.sourceText).includes(squash(med.name))) return [];
    return [{
      name: med.name,
      dosage: keepIfNumbersSpoken(med.dosage, found.sourceText),
      instruction: keepIfNumbersSpoken(med.instruction, found.sourceText),
      confirmed: false as const,
    }];
  });
}

export function validateSummary(output: LlmOutput, material: Material): SummaryResult {
  const next = output.nextVisit;
  const nextFound = next ? ground(next, material) : null;

  return {
    sentences: buildSentences(output, material),
    summary: {
      symptoms: groundedTexts(output.symptoms, material),
      findings: groundedTexts(output.findings, material),
      tests: groundedTexts(output.tests, material),
      precautions: groundedTexts(output.precautions, material),
      lifestyle: groundedTexts(output.lifestyle, material),
      next_visit_date: next && nextFound
        ? resolveNextVisit(next.when, material.visitDate, nextFound.sourceText)
        : null,
    },
    medications: buildMedications(output, material),
  };
}

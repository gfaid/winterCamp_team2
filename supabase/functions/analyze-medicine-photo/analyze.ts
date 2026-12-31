// 사진에서 약 목록 만들기: LLM(형식이 틀리면 한 번만 재시도) → 범위와 개인정보 확인
import { maskPersonalInfo } from "../analyze-prescription/mask.ts";
import { buildPrompt, SYSTEM_PROMPT } from "./prompt.ts";
import { REFERENCE } from "./reference.ts";
import { llmOutputSchema, type Photo, type PhotoAnalysis, type PhotoRequest } from "./schema.ts";

export type AskLlm = (system: string, user: string, image: Photo) => Promise<unknown>;

/** 규칙 뒤에 시험에서 얻은 참고 자료(reference.md)를 붙인다. */
const SYSTEM = `${SYSTEM_PROMPT}\n\n${REFERENCE}`;

export class AnalysisError extends Error {}

const MAX_MEDICINES = 60;
const MAX_NAME = 100;
const MAX_DOSAGE = 30;
const MAX_INSTRUCTION = 100;

export async function analyzePhoto(
  { image, usage }: PhotoRequest,
  askLlm: AskLlm,
): Promise<PhotoAnalysis> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = llmOutputSchema.safeParse(
      await askLlm(SYSTEM, buildPrompt(usage), image),
    );
    if (parsed.success) return clean(parsed.data);
  }
  throw new AnalysisError("약 목록을 사용할 수 없습니다.");
}

/** 가리지 못한 개인정보를 옮겼을 때를 대비해 한 번 더 가린다. */
const tidy = (value: string, max: number) => maskPersonalInfo(value).trim().slice(0, max);

/** 약국이 앞에 붙인 표시와, 칸이 모자라 끝에 남은 표시를 뺀다. */
const tidyName = (name: string) =>
  name
    .replace(/^(?:[\s@*!▲△★-]|(?:비|급|대체)\)|\[임부\]|\((?:대|비|급|일부급|임부금기)\))+/, "")
    .replace(/(?:[\s_…<([]|\.{2,})+$/, "");

/** "1.00정"은 "1정"으로 쓴다. */
const tidyDosage = (dosage: string) =>
  dosage.replace(/(\d+)\.(\d*?)0+(?!\d)/, (_, whole, part) => part ? `${whole}.${part}` : whole);

const inRange = (value: number | null, max: number) =>
  value !== null && Number.isInteger(value) && value >= 1 && value <= max ? value : null;

/** 이름은 휴대폰이 자기가 읽은 글자와 한 번 더 견준다. 여기서는 모양만 바로잡는다. */
export function clean({ medicines, unreadable }: PhotoAnalysis): PhotoAnalysis {
  const named = medicines.filter(({ name }) => /[\p{L}\p{N}]/u.test(name));
  const nameless = medicines.length - named.length;
  return {
    medicines: named.slice(0, MAX_MEDICINES).map((medicine) => ({
      name: tidy(tidyName(medicine.name), MAX_NAME),
      dosage: tidy(tidyDosage(medicine.dosage), MAX_DOSAGE),
      timesPerDay: inRange(medicine.timesPerDay, 24),
      days: inRange(medicine.days, 365),
      instruction: tidy(medicine.instruction, MAX_INSTRUCTION),
      uncertain: medicine.uncertain || medicine.name.trim().length > MAX_NAME,
    })),
    unreadable: Math.min(Math.max(0, Math.trunc(unreadable)) + nameless, MAX_MEDICINES),
  };
}

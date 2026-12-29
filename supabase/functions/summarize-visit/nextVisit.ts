// "3개월 뒤", "4월 3일" 같은 표현을 실제 날짜로 바꿉니다.
// 원칙: 조금이라도 확실하지 않으면 null (화면에서 사용자가 직접 입력).
import type { When } from "./schema.ts";

// 숫자를 말로 한 표현 (1~12만 지원, 그 밖은 아라비아 숫자만 인정)
const KOREAN_NUMBERS: Record<number, string[]> = {
  1: ["일", "한"],
  2: ["이", "두"],
  3: ["삼", "세", "석"],
  4: ["사", "네", "넉"],
  5: ["오", "다섯"],
  6: ["육", "여섯"],
  7: ["칠", "일곱"],
  8: ["팔", "여덟"],
  9: ["구", "아홉"],
  10: ["십", "열"],
  11: ["십일", "열한"],
  12: ["십이", "열두"],
};

// 날짜 수를 한 낱말로 말하는 표현
const DAY_WORDS: Record<number, string> = {
  2: "이틀",
  3: "사흘",
  4: "나흘",
  5: "닷새",
  10: "열흘",
  15: "보름",
};

const UNIT_WORDS = {
  day: ["일"],
  week: ["주"],
  month: ["개월", "달"],
};

/** 근거 원문에 정말 그 기간이나 날짜가 나오는지 확인합니다. */
function isSpoken(when: Exclude<When, { type: "unclear" }>, sourceText: string): boolean {
  const text = sourceText.replace(/\s/g, "");

  if (when.type === "date") {
    return new RegExp(`(?<!\\d)${when.month}월${when.day}일`).test(text);
  }

  const numbers = [String(when.amount), ...(KOREAN_NUMBERS[when.amount] ?? [])];
  const phrases = numbers.flatMap((n) => UNIT_WORDS[when.unit].map((u) => n + u));
  if (when.unit === "day" && DAY_WORDS[when.amount]) phrases.push(DAY_WORDS[when.amount]);

  // "2~3주"처럼 범위로 말한 경우는 불분명한 것으로 봅니다.
  if (/\d[~\-]\d|에서\d/.test(text)) return false;
  return phrases.some((p) => new RegExp(`(?<!\\d)${p}`).test(text));
}

const toText = (d: Date) => d.toISOString().slice(0, 10);

/** 달을 더합니다. 11월 30일 + 3개월처럼 날짜가 없으면 그 달의 마지막 날로 맞춥니다. */
function addMonths(base: Date, months: number): Date {
  const y = base.getUTCFullYear();
  const m = base.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(base.getUTCDate(), lastDay)));
}

export function resolveNextVisit(
  when: When,
  visitDate: string,
  sourceText: string,
): string | null {
  if (when.type === "unclear" || !isSpoken(when, sourceText)) return null;
  const base = new Date(`${visitDate}T00:00:00Z`);

  if (when.type === "after") {
    if (when.unit === "month") return toText(addMonths(base, when.amount));
    const days = when.unit === "week" ? when.amount * 7 : when.amount;
    return toText(new Date(base.getTime() + days * 86_400_000));
  }

  // 연도는 말하지 않으므로, 진료일 이후에 처음 오는 그 날짜로 정합니다.
  for (const year of [base.getUTCFullYear(), base.getUTCFullYear() + 1]) {
    const date = new Date(Date.UTC(year, when.month - 1, when.day));
    const exists = date.getUTCMonth() === when.month - 1; // 2월 30일 같은 날짜 거르기
    if (exists && date > base) return toText(date);
  }
  return null;
}

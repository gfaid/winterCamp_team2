// LLM이 만든 설명에 "없는 숫자"나 "대화 원문 베끼기"가 있는지 확인한다.
import type { Context } from "./schema.ts";

const COPY_LENGTH = 15; // 공백을 빼고 이만큼 똑같으면 원문을 옮긴 것으로 본다

const squash = (s: string) => s.replace(/\s/g, "");
const numbers = (s: string): string[] => s.match(/\d+(\.\d+)?/g) ?? [];

export function hasUnknownNumber(explanation: string, context: Context): boolean {
  const source = [context.sentence, ...context.memos, ...context.conversation.map((c) => c.text)];
  const known = new Set(numbers(source.join(" ")));
  return numbers(explanation).some((n) => !known.has(n));
}

/** 보호자에게 대화 원문이 새지 않게 한다. 요약 문장에 이미 있는 말은 괜찮다. */
export function quotesConversation(explanation: string, context: Context): boolean {
  const output = squash(explanation);
  const visible = squash(context.sentence);
  return context.conversation.some(({ text }) => {
    const line = squash(text);
    for (let i = 0; i + COPY_LENGTH <= line.length; i++) {
      const piece = line.slice(i, i + COPY_LENGTH);
      if (output.includes(piece) && !visible.includes(piece)) return true;
    }
    return false;
  });
}

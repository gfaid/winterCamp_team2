import { assertEquals, assertRejects } from "@std/assert";
import { buildContext } from "./context.ts";
import { ASK_DOCTOR, explain, ExplanationError, NO_SOURCE } from "./explain.ts";

const segments = [1, 2, 3, 4, 5, 6, 7].map((seq) => ({
  seq,
  speaker: "doctor" as const,
  text: seq === 4 ? "저녁 드시고 나서 삼십 분 동안 꼭 천천히 걸어 주세요" : `다른 말 ${seq}`,
  start_ms: seq * 1000,
  end_ms: seq * 1000 + 500,
}));
const material = {
  visitDate: "2026-03-20",
  segments,
  manualNote: "물 자주 마시기",
  askedQuestions: [],
};
const context = buildContext({ text: "저녁 먹고 걸으세요.", segment_seqs: [4] }, material);

/** 준비한 답을 차례대로 돌려주는 가짜 LLM */
function fakeLlm(...answers: [string, boolean?][]) {
  let calls = 0;
  return {
    ask: () => {
      const [explanation, needsAskDoctor = false] = answers[calls++] ?? [""];
      return Promise.resolve({ explanation, needsAskDoctor });
    },
    count: () => calls,
  };
}

Deno.test("근거와 앞뒤 2개의 대화만 쓴다", () => {
  assertEquals(context.conversation.length, 5);
  assertEquals(context.memos, []);
});

Deno.test("의사가 말하지 않은 점이 있으면 물어보기 안내를 붙인다", async () => {
  const llm = fakeLlm(["식사 후에 걸으면 돼요.", true]);
  assertEquals(await explain(context, llm.ask), `식사 후에 걸으면 돼요. ${ASK_DOCTOR}`);
});

Deno.test("없는 숫자나 원문 베끼기는 한 번 다시 시도한다", async () => {
  const llm = fakeLlm(["하루 90분 걸으세요."], ["식사 후에 걸으면 돼요."]);
  assertEquals(await explain(context, llm.ask), "식사 후에 걸으면 돼요.");
  assertEquals(llm.count(), 2);

  const copy = fakeLlm(["의사 선생님이 " + segments[3]?.text], [segments[3]?.text ?? ""]);
  await assertRejects(() => explain(context, copy.ask), ExplanationError);
  assertEquals(copy.count(), 2);
});

Deno.test("근거가 없으면 LLM을 부르지 않는다", async () => {
  const llm = fakeLlm();
  const empty = buildContext({ text: "기록된 내용이 없어요", segment_seqs: [] }, {
    ...material,
    segments: [],
    manualNote: "",
  });
  assertEquals(await explain(empty, llm.ask), NO_SOURCE);
  assertEquals(llm.count(), 0);
});

Deno.test("메모에서 나온 문장은 메모를 근거로 쓴다", () => {
  const fromMemo = buildContext({ text: "물을 드세요.", segment_seqs: [] }, material);
  assertEquals(fromMemo.memos, ["물 자주 마시기"]);
});

import { assert, assertEquals, assertRejects } from "@std/assert";

import {
  generateQuestions,
  type LLM,
  type NewQuestion,
  normalizeQuestion,
  requestSchema,
  selectQuestions,
  speakerUpdates,
  type Store,
  SYSTEM_PROMPT,
} from "./logic.ts";
import { toPastVisit } from "./store.ts";

const past = { visitId: "v-past", date: "2026-03-19T16:00:00Z", hospitalName: "가온내과", summary: ["혈압"] };
const segments = [
  { seq: 1, rawSpeaker: "1", text: "혈압이 조금 높네요" },
  { seq: 2, rawSpeaker: "2", text: "네" },
  { seq: 3, rawSpeaker: null, text: "음" },
];
const question = (text: string, evidence_visit_id: string | null = null) => ({ text, evidence_visit_id });

function fakeStore(existing: string[] = []) {
  const inserted: NewQuestion[] = [];
  const speakers: [number[], string][] = [];
  const store: Store = {
    healthProfile: () => Promise.resolve(null),
    pastVisits: () => Promise.resolve([past]),
    existingQuestions: () => Promise.resolve(existing),
    insertQuestions: (rows) => {
      inserted.push(...rows);
      return Promise.resolve(rows.map((row, i) => ({ ...row, id: `q${i}`, source: "ai" as const })));
    },
    setSpeaker: (seqs, speaker) => {
      speakers.push([seqs, speaker]);
      return Promise.resolve();
    },
  };
  return { store, inserted, speakers };
}

Deno.test("requestSchema: 크기 한도를 넘으면 거절한다", () => {
  const visitId = "70000000-0000-4000-8000-000000000001";
  const ok = (recentSegments: unknown) => requestSchema.safeParse({ visitId, recentSegments }).success;
  assert(ok(segments));
  assert(!ok(Array(101).fill(segments[0])));
  assert(!ok([{ seq: 1, rawSpeaker: "1", text: "가".repeat(2001) }]));
  assert(!ok([{ seq: -1, rawSpeaker: "1", text: "네" }]));
});

Deno.test("selectQuestions: 중복을 빼고 3개까지, 근거는 넘긴 진료만 인정한다", () => {
  assertEquals(normalizeQuestion("혈당은  언제 다시 검사하나요?"), normalizeQuestion("혈당은 언제다시 검사하나요"));
  const selected = selectQuestions(
    [
      question("혈당은 언제 다시 검사하나요"),
      question("혈압은 얼마가 정상인가요?", "v-past"),
      question("혈압은 얼마가 정상인가요"),
      question("   "),
      question("가".repeat(61)),
      question("짜게 먹으면 안 되나요?", "made-up"),
      question("운동은 해도 되나요?"),
      question("약은 언제 먹나요?"),
    ],
    ["혈당은 언제 다시 검사하나요?"],
    [past],
  );
  assertEquals(selected, [
    // 한국 시간 기준 날짜
    { text: "혈압은 얼마가 정상인가요?", evidence_visit_id: "v-past", evidence_label: "3월 20일 가온내과" },
    { text: "짜게 먹으면 안 되나요?", evidence_visit_id: null, evidence_label: null },
    { text: "운동은 해도 되나요?", evidence_visit_id: null, evidence_label: null },
  ]);
});

Deno.test("speakerUpdates: 확실한 화자만 바꾼다", () => {
  assertEquals(speakerUpdates(segments, [{ rawSpeaker: "1", role: "doctor" }, { rawSpeaker: "2", role: "unknown" }]), [
    { speaker: "doctor", seqs: [1] },
  ]);
  assertEquals(speakerUpdates(segments, [{ rawSpeaker: "1", role: "doctor" }, { rawSpeaker: "1", role: "patient" }]), []);
});

Deno.test("generateQuestions: LLM에 자료를 넘기고 새 질문과 화자를 저장한다", async () => {
  const { store, inserted, speakers } = fakeStore(["약은 언제 먹나요?"]);
  const llm: LLM = (request) => {
    assertEquals(request.system, SYSTEM_PROMPT);
    assertEquals(request.effort, "low");
    assertEquals(request.timeoutMs, 10_000);
    const input = JSON.parse(request.user);
    assertEquals(input.conversation.length, 3);
    assertEquals(input.pastVisits, [past]);
    assertEquals(input.existingQuestions, ["약은 언제 먹나요?"]);
    return Promise.resolve({
      questions: [question("약은 언제 먹나요"), question("혈압은 언제 다시 재나요?")],
      speakers: [{ rawSpeaker: "1", role: "doctor" }, { rawSpeaker: "2", role: "patient" }],
    });
  };
  const result = await generateQuestions(segments, store, llm);
  assertEquals(result, [{
    id: "q0",
    source: "ai",
    text: "혈압은 언제 다시 재나요?",
    evidence_visit_id: null,
    evidence_label: null,
  }]);
  assertEquals(inserted.length, 1);
  assertEquals(speakers, [[[1], "doctor"], [[2], "patient"]]);
});

Deno.test("generateQuestions: 대화가 없으면 LLM을 부르지 않고, 질문이 없으면 저장하지 않는다", async () => {
  const { store, inserted } = fakeStore();
  const fail: LLM = () => Promise.reject(new Error("called"));
  assertEquals(await generateQuestions([{ seq: 1, rawSpeaker: "1", text: "  " }], store, fail), []);
  await assertRejects(() => generateQuestions(segments, store, fail), Error, "called");
  assertEquals(await generateQuestions(segments, store, () => Promise.resolve({ questions: [], speakers: [] })), []);
  assertEquals(inserted, []);
});

Deno.test("toPastVisit: 요약 항목과 문장을 순서대로 모은다", () => {
  const row = {
    id: "v",
    started_at: null,
    created_at: "2026-01-01T00:00:00Z",
    hospitals: null,
    visit_summaries: { symptoms: ["기침"], findings: [], tests: [], precautions: [], lifestyle: ["물 마시기"] },
    summary_sentences: [{ ord: 2, text: "둘" }, { ord: 1, text: "하나" }],
  };
  assertEquals(toPastVisit(row), {
    visitId: "v",
    date: "2026-01-01T00:00:00Z",
    hospitalName: null,
    summary: ["증상: 기침", "생활: 물 마시기", "하나", "둘"],
  });
});

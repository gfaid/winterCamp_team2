import { assert, assertEquals } from "@std/assert";
import { type JobDeps, runSummaryJob } from "./job.ts";
import { askSummaryLlm } from "./llm.ts";
import { toKoreanDate } from "./repository.ts";

const material = {
  visitDate: "2026-03-20",
  segments: [],
  manualNote: "물 자주 마시기",
  askedQuestions: [],
};

const goodAnswer = {
  sentences: [{ text: "물을 자주 드세요.", segment_seqs: [], memo_ids: ["note"] }],
  symptoms: [],
  findings: [],
  tests: [],
  precautions: [],
  lifestyle: [],
  medications: [],
  nextVisit: null,
};

/** 어떤 일이 일어났는지 log에 적는 가짜 도구들 */
function fakeDeps(overrides: Partial<JobDeps> = {}) {
  const log: string[] = [];
  const note = (name: string) => () => Promise.resolve(void log.push(name));
  const deps: JobDeps = {
    loadMaterial: () => Promise.resolve(material),
    askLlm: () => Promise.resolve(goodAnswer),
    save: () => Promise.resolve((log.push("save"), true)),
    markFailed: note("failed"),
    notify: note("notify"),
    report: (stage) => void log.push(`report:${stage}`),
    ...overrides,
  };
  return { deps, log };
}

Deno.test("저장한 뒤에만 알림을 보낸다", async () => {
  const { deps, log } = fakeDeps();
  await runSummaryJob(deps);
  assertEquals(log, ["save", "notify"]);
});

Deno.test("중복 호출: 저장하지 않은 쪽은 알림을 보내지 않는다", async () => {
  let done = false;
  const { deps, log } = fakeDeps();
  deps.save = () => Promise.resolve(done ? false : (done = true));

  await Promise.all([runSummaryJob(deps), runSummaryJob(deps)]);

  assertEquals(log, ["notify"]);
});

Deno.test("요약에 실패하면 failed로 바꾸고 알리지 않는다", async () => {
  const { deps, log } = fakeDeps({ askLlm: () => Promise.reject(new Error("down")) });
  await runSummaryJob(deps);
  assertEquals(log, ["report:summary", "failed"]);
});

Deno.test("알림이 실패해도 요약 성공은 유지한다", async () => {
  const { deps, log } = fakeDeps({ notify: () => Promise.reject(new Error("no notify")) });
  await runSummaryJob(deps);
  assertEquals(log, ["save", "report:notify"]);
});

/** Claude API 대신 정해진 답을 돌려주는 가짜 fetch */
function fakeApi(text: string, seen: string[]): typeof fetch {
  return (_url, init) => {
    seen.push(String(init?.body));
    return Promise.resolve(Response.json({
      id: "msg",
      type: "message",
      role: "assistant",
      model: "test",
      content: [{ type: "text", text }],
      stop_reason: "end_turn",
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  };
}

Deno.test("callLLM 연결: 우리 스키마를 보내고, 형식 오류는 null로 바꾼다", async () => {
  Deno.env.set("LLM_API_KEY", "test-key");
  const seen: string[] = [];

  const ok = await askSummaryLlm("s", "u", { fetch: fakeApi(JSON.stringify(goodAnswer), seen) });
  assertEquals(ok, goodAnswer);
  const sent = JSON.parse(seen[0] ?? "{}");
  assert(sent.output_config.format.schema.properties.nextVisit);
  assert(!seen[0]?.includes('"oneOf"')); // 구조화 출력이 지원하지 않는 키워드

  assertEquals(await askSummaryLlm("s", "u", { fetch: fakeApi("{}", seen) }), null);
  Deno.env.delete("LLM_API_KEY");
});

Deno.test("진료일은 한국 날짜로 계산한다", () => {
  assertEquals(toKoreanDate("2026-03-19T16:00:00Z"), "2026-03-20");
});

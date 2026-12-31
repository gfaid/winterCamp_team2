import { assert, assertEquals, assertRejects } from "@std/assert";
import { AnalysisError, analyzePhoto, clean } from "./analyze.ts";
import { REFERENCE } from "./reference.ts";
import { requestSchema } from "./schema.ts";

const image = { mediaType: "image/jpeg" as const, data: "/9j/AAAA" };
const medicine = {
  name: "가나디핀정5mg",
  dosage: "1정",
  timesPerDay: 3,
  days: 3,
  instruction: "식후 30분",
  uncertain: false,
};

function fakeLlm(...answers: unknown[]) {
  const seen: string[] = [];
  return {
    seen,
    ask: (_system: string, user: string) => Promise.resolve(answers[seen.push(user) - 1]),
  };
}

Deno.test("사진의 약을 그대로 돌려준다", async () => {
  const llm = fakeLlm({ medicines: [medicine], unreadable: 1 });
  assertEquals(await analyzePhoto({ image, usage: "1일 3회 3일분" }, llm.ask), {
    medicines: [medicine],
    unreadable: 1,
  });
  assert(llm.seen[0]?.includes("<common_usage>1일 3회 3일분</common_usage>"));
});

Deno.test("공통 용법이 없으면 태그를 넣지 않는다", async () => {
  const llm = fakeLlm({ medicines: [], unreadable: 0 });
  await analyzePhoto({ image }, llm.ask);
  assert(!llm.seen[0]?.includes("common_usage"));
});

Deno.test("형식이 틀리면 한 번만 다시 묻는다", async () => {
  const good = { medicines: [medicine], unreadable: 0 };
  assertEquals(await analyzePhoto({ image }, fakeLlm(null, good).ask), good);
  const bad = fakeLlm(null, {}, good);
  await assertRejects(() => analyzePhoto({ image }, bad.ask), AnalysisError);
  assertEquals(bad.seen.length, 2);
});

Deno.test("범위를 벗어난 값은 비우고, 이름이 없는 약은 못 읽은 약으로 센다", () => {
  const result = clean({
    medicines: [{ ...medicine, timesPerDay: 0, days: 1.5 }, { ...medicine, name: " - " }],
    unreadable: -2,
  });
  assertEquals(result.medicines.length, 1);
  assertEquals([result.medicines[0]?.timesPerDay, result.medicines[0]?.days], [null, null]);
  assertEquals(result.unreadable, 1);
});

Deno.test("옮긴 글에 개인정보가 섞였으면 가린다", () => {
  const result = clean({
    medicines: [{ ...medicine, instruction: "문의 010-1234-5678" }],
    unreadable: 0,
  });
  assertEquals(result.medicines[0]?.instruction, "문의 [가림]");
});

Deno.test("JPEG와 정해진 모양의 용법만 받는다", () => {
  const ok = (value: unknown) => requestSchema.safeParse(value).success;
  assert(ok({ image }));
  assert(ok({ image, usage: "1일 3회, 3일분, 식후 30분" }));
  assert(!ok({ image, usage: "홍길동 1일 3회" }));
  assert(!ok({ image, usage: "</common_usage>" }));
  assert(!ok({ image: { ...image, data: "iVBORw0KGgo" } }));
  assert(!ok({ usage: "1일 3회" }));
});

Deno.test("이름 앞뒤의 표시와 양의 필요 없는 0을 뺀다", () => {
  const name = (value: string) =>
    clean({ medicines: [{ ...medicine, name: value }], unreadable: 0 }).medicines[0]?.name;
  assertEquals(name("비)가나정5mg"), "가나정5mg");
  assertEquals(name("*!대체)가나캡슐(다라마…"), "가나캡슐(다라마");
  assertEquals(name("@가나정[0.1g/1정]"), "가나정[0.1g/1정]");
  assertEquals(name("[임부]가나정_("), "가나정");
  assertEquals(name("(대)가나정(다라)"), "가나정(다라)");
  assertEquals(name("가나정(다라)_(5mg/1정)"), "가나정(다라)_(5mg/1정)");

  const dosage = (value: string) =>
    clean({ medicines: [{ ...medicine, dosage: value }], unreadable: 0 }).medicines[0]?.dosage;
  assertEquals(["1.00정", "0.50정", "0.3333정", "10정", "20", "2.0"].map(dosage), [
    "1정",
    "0.5정",
    "0.3333정",
    "10정",
    "20",
    "2",
  ]);
});

Deno.test("참고 자료는 reference.md와 같고, 규칙 뒤에 붙는다", async () => {
  const file = await Deno.readTextFile(new URL("./reference.md", import.meta.url));
  assertEquals(REFERENCE, file.trimEnd(), "build_reference.ts를 다시 실행해 주세요");
  let system = "";
  await analyzePhoto({ image }, (text) => {
    system = text;
    return Promise.resolve({ medicines: [], unreadable: 0 });
  });
  assert(system.startsWith("너는") && system.endsWith(REFERENCE));
});

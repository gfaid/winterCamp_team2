// 평가용: 가상 처방전(eval/cases.json)을 실제 LLM으로 분석해 기대한 답과 다른 칸과 걸린 시간을 보여 준다.
// 사용법: deno run --config supabase/functions/deno.json --allow-env --allow-read --allow-net=api.anthropic.com \
//          supabase/functions/analyze-prescription/eval/run_eval.ts [번호 ...] [--effort=medium]
// 기대한 답의 "a|b"는 둘 다 맞음, uncertain이 null이면 어느 쪽이든 맞음을 뜻한다.
import { callLLM } from "../../_shared/llm.ts";
import { analyze } from "../analyze.ts";
import { type FoundMedicine, llmOutputSchema, type Row } from "../schema.ts";

type Expected = Omit<FoundMedicine, "uncertain"> & { uncertain: boolean | null };
type Case = { name: string; rows: Row[]; expected: Expected[] };

const cases: Case[] = JSON.parse(await Deno.readTextFile(new URL("cases.json", import.meta.url)));
const effort = Deno.args.includes("--effort=medium") ? "medium" : "low";
const picked = Deno.args.filter((arg) => !arg.startsWith("--"));

const squash = (value: unknown) => JSON.stringify(value).replace(/\s/g, "");

function differences(actual: FoundMedicine | undefined, expected: Expected | undefined): string[] {
  if (!actual || !expected) {
    return [`${actual ? "더 찾은" : "놓친"} 약: ${(actual ?? expected)?.name}`];
  }
  return (Object.keys(expected) as (keyof Expected)[]).flatMap((key) => {
    const wanted = expected[key];
    if (key === "uncertain" && wanted === null) return [];
    const options = typeof wanted === "string" ? wanted.split("|") : [wanted];
    if (options.some((option) => squash(option) === squash(actual[key]))) return [];
    return [`${actual.name} ${key}: ${squash(actual[key])} (기대 ${squash(wanted)})`];
  });
}

for (const { name, rows, expected } of cases) {
  if (picked.length > 0 && !picked.some((number) => name.startsWith(number))) continue;
  let raw: unknown;
  const started = performance.now();
  const medicines = await analyze(
    rows,
    async (system, user) =>
      raw = await callLLM({ system, user, schema: llmOutputSchema, effort, timeoutMs: 30_000 }),
  );
  const seconds = ((performance.now() - started) / 1000).toFixed(1);

  const count = Math.max(medicines.length, expected.length);
  const wrong = Array.from({ length: count }, (_, i) => differences(medicines[i], expected[i]))
    .flat();
  console.log(`\n===== ${name} (${effort}, ${seconds}초): ${wrong.length ? "다름" : "맞음"}`);
  wrong.forEach((line) => console.log(`  ${line}`));
  if (wrong.length > 0) console.log("  LLM 원본:", JSON.stringify(raw));
}

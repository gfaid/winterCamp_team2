// 평가용: 저장해 둔 LLM 답변(eval/responses)을 실제 검사 코드에 통과시켜 결과를 보여 줍니다.
// 사용법: deno run --allow-read eval/run_eval.ts
import { materialSchema } from "../schema.ts";
import { parseLlmOutput, summarize } from "../summarize.ts";

const root = new URL("../", import.meta.url);
const names = [...Deno.readDirSync(new URL("fixtures/", root))].map((e) => e.name).sort();

for (const name of names) {
  const read = (path: string) => Deno.readTextFile(new URL(path, root));
  const material = materialSchema.parse(JSON.parse(await read(`fixtures/${name}`)));
  const raw = await read(`eval/responses/${name}`);
  const output = parseLlmOutput(raw);
  console.log(`\n===== ${name} =====`);
  console.log("형식 검사:", output ? "통과" : "실패");
  if (output) console.log("LLM 원본:", JSON.stringify(output));
  console.log("검사 후:", JSON.stringify(await summarize(material, () => Promise.resolve(raw))));
}

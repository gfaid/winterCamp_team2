// 평가용: fixture 하나에 대해 LLM에게 보낼 지시문 전체를 출력합니다.
// 사용법: deno run --allow-read eval/print_prompt.ts fixtures/01-blood-sugar.json
import { materialSchema } from "../schema.ts";
import { buildUserPrompt, SYSTEM_PROMPT } from "../prompt.ts";

const material = materialSchema.parse(JSON.parse(await Deno.readTextFile(Deno.args[0])));
console.log(`[시스템 지시]\n${SYSTEM_PROMPT}\n\n[사용자 메시지]\n${buildUserPrompt(material)}`);

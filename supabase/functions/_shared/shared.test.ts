/* eslint-disable no-console */
import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { requireUser } from "./auth.ts";
import { z } from "./deps.ts";
import { AppError, forbidden } from "./errors.ts";
import { createHandler, json } from "./http.ts";
import { callLLM, LLMError } from "./llm.ts";

const post = (body: unknown) =>
  new Request("http://localhost/fn", { method: "POST", body: JSON.stringify(body) });

const echo = createHandler("echo", z.object({ id: z.uuid() }), (input) => Promise.resolve(json(input)));

Deno.test("createHandler: 입력을 검증하고 계약의 오류 형식으로 답한다", async () => {
  const id = "33333333-3333-4333-8333-333333333333";
  assertEquals(await (await echo(post({ id }))).json(), { id });

  const invalid = await echo(post({ id: "x" }));
  assertEquals(invalid.status, 400);
  assertEquals((await invalid.json()).error.code, "invalid_input");

  const denied = createHandler("denied", z.unknown(), () => Promise.reject(forbidden()));
  assertEquals((await denied(post({}))).status, 403);
  assertEquals((await echo(new Request("http://localhost/fn"))).status, 405);
  assertEquals((await echo(new Request("http://localhost/fn", { method: "OPTIONS" }))).status, 204);
});

Deno.test("createHandler: 내부 오류의 내용을 응답과 로그에 남기지 않는다", async () => {
  const logged: unknown[] = [];
  const original = console.error;
  console.error = (...args) => logged.push(...args);
  try {
    const broken = createHandler("broken", z.unknown(), () => Promise.reject(new Error("비밀 진료 내용")));
    const response = await broken(post({}));
    assertEquals(response.status, 500);
    assertEquals((await response.text()).includes("비밀"), false);
    assertEquals(logged.join(" ").includes("비밀"), false);
  } finally {
    console.error = original;
  }
});

Deno.test("requireUser: 토큰이 없으면 401", async () => {
  const error = await assertRejects(() => requireUser(post({})), AppError);
  assertEquals(error.status, 401);
});

const schema = z.object({ answer: z.string() });
const request = { system: "s", user: "u", schema };

function fakeClaude(stopReason: string, text: string, seen: Request[] = []): typeof fetch {
  return (input, init) => {
    seen.push(new Request(input, init));
    return Promise.resolve(Response.json({
      id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6",
      content: [{ type: "text", text }], stop_reason: stopReason, stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  };
}

async function withEnv(values: Record<string, string>, run: () => Promise<void>) {
  const names = ["LLM_PROVIDER", "LLM_MODEL", "LLM_API_KEY"];
  const before = names.map((name) => [name, Deno.env.get(name)] as const);
  names.forEach((name) => Deno.env.delete(name));
  Object.entries(values).forEach(([name, value]) => Deno.env.set(name, value));
  try {
    await run();
  } finally {
    before.forEach(([name, value]) => value === undefined ? Deno.env.delete(name) : Deno.env.set(name, value));
  }
}

Deno.test("callLLM: 환경변수의 모델을 쓰고 검증된 값을 돌려준다", () =>
  withEnv({ LLM_PROVIDER: "anthropic", LLM_MODEL: "claude-test", LLM_API_KEY: "k" }, async () => {
    const seen: Request[] = [];
    const result = await callLLM(request, { fetch: fakeClaude("end_turn", '{"answer":"네"}', seen) });
    assertEquals(result, { answer: "네" });
    const body = await seen[0]!.json();
    assertEquals(body.model, "claude-test");
    assertEquals(body.output_config.format.type, "json_schema");
  }));

Deno.test("callLLM: 사진을 글보다 먼저 보낸다", () =>
  withEnv({ LLM_API_KEY: "k" }, async () => {
    const seen: Request[] = [];
    const image = { mediaType: "image/jpeg" as const, data: "/9j/AAAA" };
    await callLLM({ ...request, image }, { fetch: fakeClaude("end_turn", '{"answer":"네"}', seen) });
    const { content } = (await seen[0]!.json()).messages[0];
    assertEquals(content[0].source, { type: "base64", media_type: "image/jpeg", data: "/9j/AAAA" });
    assertEquals(content[1], { type: "text", text: "u" });
  }));

Deno.test("callLLM: 거절, 잘린 응답, 틀린 형식, 설정 없음을 구분한다", () =>
  withEnv({ LLM_API_KEY: "k" }, async () => {
    const reason = async (stop: string, text: string) =>
      (await assertRejects(() => callLLM(request, { fetch: fakeClaude(stop, text) }), LLMError)).reason;
    assertEquals(await reason("refusal", ""), "refused");
    assertEquals(await reason("max_tokens", '{"ans'), "invalid_output");
    assertEquals(await reason("end_turn", '{"wrong":1}'), "invalid_output");
    Deno.env.delete("LLM_API_KEY");
    assertEquals((await assertRejects(() => callLLM(request), LLMError)).reason, "not_configured");
  }));

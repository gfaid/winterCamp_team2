import { assertEquals, assertRejects, assertThrows } from "@std/assert";

import { AppError } from "../_shared/errors.ts";
import { assertLiveVisit } from "./access.ts";
import { issueSttToken } from "./soniox.ts";

const live = { patient_id: "me", consent: "granted", status: "in_progress" };

Deno.test("assertLiveVisit: 본인의 동의한 진료 중인 진료만 통과한다", () => {
  assertLiveVisit(live, "me");
  const code = (visit: typeof live | null, userId = "me") =>
    assertThrows(() => assertLiveVisit(visit, userId), AppError).code;
  assertEquals(code(null), "not_found");
  assertEquals(code(live, "guardian"), "forbidden");
  assertEquals(code({ ...live, consent: "declined" }), "consent_required");
  assertEquals(code({ ...live, consent: "unknown" }), "consent_required");
  assertEquals(code({ ...live, status: "processing" }), "visit_not_in_progress");
});

Deno.test("issueSttToken: 임시 키를 요청하고 계약 형식으로 돌려준다", async () => {
  let seen: Request | undefined;
  const fake: typeof fetch = (input, init) => {
    seen = new Request(input, init);
    return Promise.resolve(Response.json({ api_key: "temp", expires_at: "2026-01-01T00:10:00Z" }, { status: 201 }));
  };
  assertEquals(await issueSttToken({ apiKey: "secret", fetch: fake }), {
    apiKey: "temp",
    expiresAt: "2026-01-01T00:10:00Z",
    model: "stt-rt-v6",
  });
  assertEquals(seen!.url, "https://api.soniox.com/v1/auth/temporary-api-key");
  assertEquals(seen!.method, "POST");
  assertEquals(seen!.headers.get("Authorization"), "Bearer secret");
  assertEquals(await seen!.json(), { usage_type: "transcribe_websocket", expires_in_seconds: 600 });
  assertEquals((await issueSttToken({ apiKey: "secret", model: "other", fetch: fake })).model, "other");
});

Deno.test("issueSttToken: 설정 없음과 Soniox 실패를 계약 오류로 바꾼다", async () => {
  const code = async (apiKey: string | undefined, fake: typeof fetch) =>
    (await assertRejects(() => issueSttToken({ apiKey, fetch: fake }), AppError)).code;
  const never: typeof fetch = () => Promise.reject(new Error("network"));
  assertEquals(await code(undefined, never), "stt_not_configured");
  assertEquals(await code("k", never), "stt_unavailable");
  assertEquals(await code("k", () => Promise.resolve(new Response("no", { status: 401 }))), "stt_unavailable");
  assertEquals(await code("k", () => Promise.resolve(Response.json({}))), "stt_unavailable");
});

import { assertEquals, assertStringIncludes } from "@std/assert";

import { handler as deleteData } from "../../functions/delete-data/handler.ts";
import { createNotifyHandler } from "../../functions/notify/handler.ts";
import { checkReceipts } from "../../functions/notify/push.ts";
import { handler as purgeAudio } from "../../functions/purge-audio/handler.ts";
import { admin, call, cleanUp, connect, family, newUser, ok, type TestUser } from "./helpers.ts";

type Sent = { to: string; body: string; data: { path: string } };

/** Expo Push 서버를 흉내 낸다. gone에 있는 토큰은 등록 해제된 것으로 답한다. */
function fakeExpo(gone: string[] = [], failures = 0) {
  const sent: Sent[] = [];
  const fetcher = ((input: string, init: RequestInit) => {
    if (failures-- > 0) return Promise.resolve(new Response("busy", { status: 429 }));
    const body = JSON.parse(String(init.body));
    if (input.endsWith("/getReceipts")) {
      const receipts = body.ids.map((id: string) => [id, { status: "error", details: { error: "DeviceNotRegistered" } }]);
      return Promise.resolve(Response.json({ data: Object.fromEntries(receipts) }));
    }
    sent.push(...body);
    return Promise.resolve(Response.json({
      data: body.map((m: Sent) =>
        gone.includes(m.to)
          ? { status: "error", details: { error: "DeviceNotRegistered" } }
          : { status: "ok", id: crypto.randomUUID() }
      ),
    }));
  }) as unknown as typeof fetch;
  const options = { fetch: fetcher, retryDelaysMs: [1, 1] };
  return { sent, options, notify: createNotifyHandler(options) };
}

const tokenOf = (user: TestUser) => `ExponentPushToken[${user.id}]`;
const registerPhone = (user: TestUser) =>
  ok(user.db.rpc("register_push_token", { token: tokenOf(user), platform: "android" }));

async function newVisit(patient: TestUser, values: Record<string, unknown> = {}): Promise<string> {
  const visit = await ok(
    admin.from("visits").insert({ patient_id: patient.id, status: "done", ...values }).select("id").single(),
  );
  return visit!.id;
}

async function upload(patient: TestUser, visitId: string): Promise<string> {
  const path = `${patient.id}/${visitId}.wav`;
  await ok(patient.db.storage.from("recordings").upload(path, new Uint8Array([1, 2, 3]), { contentType: "audio/wav" }));
  await ok(
    admin.from("visits").update({ audio_path: path, audio_expires_at: new Date(Date.now() + 1000).toISOString() })
      .eq("id", visitId),
  );
  return path;
}

const fileNames = async (user: TestUser) =>
  (await ok(admin.storage.from("recordings").list(user.id)))!.map((f) => f.name);

Deno.test("notify: 요약 알림은 본인과 허락된 보호자에게 한 번만 간다", async () => {
  try {
    const [guardian, ward, stranger] = await family(4, ["김가상", "이가상", "박가상"]) as [TestUser, TestUser, TestUser];
    await connect(guardian, ward);
    await Promise.all([guardian, ward, stranger].map(registerPhone));
    const visitId = await newVisit(ward);
    const { sent, notify } = fakeExpo([], 1); // 첫 요청은 429, 다시 시도해 성공

    assertEquals((await call(notify, { type: "summary_ready", visitId }, ward.token)).body, { sent: 2 });
    assertEquals(sent.map((m) => m.to).sort(), [tokenOf(guardian), tokenOf(ward)].sort());
    assertEquals(sent[0]!.body, "이가상님의 진료 요약이 도착했어요");
    assertEquals(sent[0]!.data.path, `/records/${visitId}`);

    // 같은 사건을 동시에 여러 번 불러도 다시 보내지 않는다
    const again = await Promise.all([1, 2, 3].map(() => call(notify, { type: "summary_ready", visitId }, ward.token)));
    assertEquals(again.map((r) => r.body.sent), [0, 0, 0]);
    assertEquals(sent.length, 2);

    // 진료의 당사자가 아니면 거절한다
    assertEquals((await call(notify, { type: "summary_ready", visitId }, guardian.token)).status, 403);
    assertEquals((await call(notify, { type: "summary_ready", visitId })).status, 401);
    const processing = await newVisit(ward, { status: "processing" });
    assertEquals((await call(notify, { type: "summary_ready", visitId: processing }, ward.token)).status, 409);
  } finally {
    await cleanUp();
  }
});

Deno.test("notify: 도착 알림은 허락한 보호자에게만 가고 병원 이름이 없다", async () => {
  try {
    const [guardian, ward] = await family(2, ["김가상", "이가상"]) as [TestUser, TestUser];
    const linkId = await connect(guardian, ward);
    await registerPhone(guardian);
    const { sent, notify } = fakeExpo();
    const first = await newVisit(ward, { status: "arrived" });
    assertEquals((await call(notify, { type: "visit_arrived", visitId: first }, ward.token)).body.sent, 0);

    await ok(ward.db.rpc("update_share", { link_id: linkId, summary: true, questions: true, audio: false, arrival: true }));
    const hospital = await ok(admin.from("hospitals").insert({ name: "비밀병원", lat: 0, lng: 0 }).select("id").single());
    const second = await newVisit(ward, { status: "arrived", hospital_id: hospital!.id });
    assertEquals((await call(notify, { type: "visit_arrived", visitId: second }, ward.token)).body.sent, 1);
    assertEquals(sent.map((m) => m.body), ["이가상님이 병원에 도착했어요"]);
    await ok(admin.from("hospitals").delete().eq("id", hospital!.id));
  } finally {
    await cleanUp();
  }
});

Deno.test("notify: 질문과 가족 연결 알림의 당사자를 확인한다", async () => {
  try {
    const [guardian, ward] = await family(2, ["김가상", "이가상"]) as [TestUser, TestUser];
    const { notify } = fakeExpo();
    const ask = () =>
      ok(guardian.db.rpc("request_link", { other_id: ward.id, my_role: "guardian", relation: "child_of" }));
    const linkId = await ask();
    const send = async (type: string, id: Record<string, string>, user: TestUser) => {
      const result = await call(notify, { type, ...id }, user.token);
      return result.body.sent ?? result.status;
    };

    assertEquals(await send("link_request", { linkId }, ward), 403);
    assertEquals(await send("link_request", { linkId }, guardian), 1);
    assertEquals(await send("link_accepted", { linkId }, ward), 403); // 아직 수락 전
    await ok(ward.db.rpc("respond_link", { link_id: linkId, accept: true }));
    assertEquals(await send("link_accepted", { linkId }, guardian), 403); // 요청한 사람은 보낼 수 없다
    assertEquals(await send("link_accepted", { linkId }, ward), 1);

    const question = await ok(
      guardian.db.from("questions").insert({ patient_id: ward.id, author_id: guardian.id, source: "guardian", text: "가상 질문" })
        .select("id").single(),
    );
    assertEquals(await send("question_added", { questionId: question!.id }, ward), 403);
    assertEquals(await send("question_added", { questionId: question!.id }, guardian), 1);

    // 해제한 뒤 다시 요청하면 새 사건이라 다시 알린다
    await ok(ward.db.rpc("revoke_link", { link_id: linkId }));
    await ask();
    assertEquals(await send("link_request", { linkId }, guardian), 1);
  } finally {
    await cleanUp();
  }
});

Deno.test("notify: 유효하지 않은 토큰을 접수 결과와 전달 결과에서 모두 지운다", async () => {
  try {
    const [guardian, ward] = await family(2, ["김가상", "이가상"]) as [TestUser, TestUser];
    await connect(guardian, ward);
    await Promise.all([guardian, ward].map(registerPhone));
    const { notify, options } = fakeExpo([tokenOf(guardian)]);
    await call(notify, { type: "summary_ready", visitId: await newVisit(ward) }, ward.token);
    const tokens = async () =>
      (await ok(admin.from("push_tokens").select("token").in("user_id", [guardian.id, ward.id])))!.map((t) => t.token);
    assertEquals(await tokens(), [tokenOf(ward)]);

    const old = new Date(Date.now() - 20 * 60_000).toISOString();
    await ok(admin.from("push_tickets").update({ created_at: old }).eq("token", tokenOf(ward)));
    await checkReceipts(admin, options);
    assertEquals(await tokens(), []);
  } finally {
    await cleanUp();
  }
});

Deno.test("delete-data: 본인의 녹음과 진료만 지우고 파일까지 지운다", async () => {
  try {
    const [guardian, ward] = await family(2, ["김가상", "이가상"]) as [TestUser, TestUser];
    await connect(guardian, ward);
    const [keep, target] = [await newVisit(ward), await newVisit(ward)];
    await upload(ward, keep);
    await upload(ward, target);
    await ok(admin.from("questions").insert([
      { patient_id: ward.id, visit_id: target, source: "ai", text: "이 진료의 AI 질문" },
      { patient_id: ward.id, source: "ai", text: "다른 질문", evidence_visit_id: target, evidence_label: "3월 20일 비밀병원" },
    ]));
    await call(fakeExpo().notify, { type: "summary_ready", visitId: target }, ward.token);

    assertEquals((await call(deleteData, { target: "visit", visitId: target }, guardian.token)).status, 404);
    assertEquals((await call(deleteData, { target: "audio", visitId: target }, ward.token)).body, { ok: true });
    assertEquals(await fileNames(ward), [`${keep}.wav`]);
    const visit = await ok(admin.from("visits").select("audio_path, audio_expires_at").eq("id", target).single());
    assertEquals(visit, { audio_path: null, audio_expires_at: null });

    assertEquals((await call(deleteData, { target: "visit", visitId: target }, ward.token)).body, { ok: true });
    assertEquals((await ok(admin.from("visits").select("id").eq("patient_id", ward.id)))!.map((v) => v.id), [keep]);
    const left = await ok(admin.from("questions").select("text, evidence_label").eq("patient_id", ward.id));
    assertEquals(left, [{ text: "다른 질문", evidence_label: null }]);
    assertEquals(await ok(admin.from("notifications").select("id").in("user_id", [ward.id, guardian.id])), []);
  } finally {
    await cleanUp();
  }
});

Deno.test("delete-data: 파일을 지우지 못하면 성공이라고 하지 않고 기록을 남긴다", async () => {
  const original = globalThis.fetch;
  try {
    const patient = await newUser("이가상");
    const visitId = await newVisit(patient);
    await upload(patient, visitId);
    globalThis.fetch = (input, init) =>
      init?.method === "DELETE" && String(input).includes("/storage/")
        ? Promise.resolve(Response.json({ message: "down" }, { status: 500 }))
        : original(input, init);
    const result = await call(deleteData, { target: "visit", visitId }, patient.token);
    globalThis.fetch = original;
    assertEquals([result.status, result.body.error?.code], [502, "file_delete_failed"]);
    assertEquals((await ok(admin.from("visits").select("id").eq("id", visitId)))!.length, 1);
  } finally {
    globalThis.fetch = original;
    await cleanUp();
  }
});

Deno.test("delete-data: 멤버가 있는 owner는 계정을 지울 수 없고, 멤버는 모두 지워진다", async () => {
  try {
    const [owner, member] = await family(2, ["김가상", "이가상"]) as [TestUser, TestUser];
    const visitId = await newVisit(member);
    await upload(member, visitId);
    const blocked = await call(deleteData, { target: "account" }, owner.token);
    assertEquals([blocked.status, blocked.body.error?.code], [409, "owner_has_members"]);

    assertEquals((await call(deleteData, { target: "account" }, member.token)).body, { ok: true });
    assertEquals(await fileNames(member), []);
    assertEquals(await ok(admin.from("profiles").select("id").eq("id", member.id)), []);
    assertEquals(await ok(admin.from("visits").select("id").eq("id", visitId)), []);
    assertEquals((await call(deleteData, { target: "account" }, owner.token)).body, { ok: true });
  } finally {
    await cleanUp();
  }
});

Deno.test("purge-audio: 비밀값이 있어야 하고, 기한이 지난 녹음만 지운다", async () => {
  Deno.env.set("CRON_SECRET", "integration-secret");
  try {
    const [patient, victim] = [await newUser("이가상"), await newUser("박가상")];
    const [expired, fresh, forged] = [await newVisit(patient), await newVisit(patient), await newVisit(patient)];
    await upload(patient, expired);
    await upload(patient, fresh);
    const victimPath = await upload(victim, await newVisit(victim));
    const past = new Date(Date.now() - 1000).toISOString();
    const future = new Date(Date.now() + 86_400_000).toISOString();
    await ok(admin.from("visits").update({ audio_expires_at: past }).eq("id", expired));
    await ok(admin.from("visits").update({ audio_expires_at: future }).eq("id", fresh));
    await ok(admin.from("visits").update({ audio_expires_at: future }).eq("patient_id", victim.id));
    // 남의 파일 경로를 자기 진료에 적어도 남의 파일은 지워지지 않는다
    await ok(patient.db.from("visits").update({ audio_path: victimPath, audio_expires_at: past }).eq("id", forged));

    assertEquals((await call(purgeAudio, {}, "wrong")).status, 401);
    assertEquals((await call(purgeAudio, {}, patient.token)).status, 401);
    assertEquals(await fileNames(patient), [`${expired}.wav`, `${fresh}.wav`].sort());

    assertEquals((await call(purgeAudio, {}, "integration-secret")).body, { purged: 2 });
    assertEquals(await fileNames(patient), [`${fresh}.wav`]);
    assertEquals((await fileNames(victim)).length, 1);
    const row = await ok(admin.from("visits").select("audio_path").eq("id", fresh).single());
    assertStringIncludes(row!.audio_path, fresh);
  } finally {
    Deno.env.delete("CRON_SECRET");
    await cleanUp();
  }
});

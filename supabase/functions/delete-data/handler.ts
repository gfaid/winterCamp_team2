import { requireUser, serviceClient } from "../_shared/auth.ts";
import { type SupabaseClient, z } from "../_shared/deps.ts";
import { AppError, notFound } from "../_shared/errors.ts";
import { createHandler, json } from "../_shared/http.ts";
import { deleteRecordings } from "../_shared/recordings.ts";

const input = z.discriminatedUnion("target", [
  z.object({ target: z.literal("audio"), visitId: z.uuid() }),
  z.object({ target: z.literal("visit"), visitId: z.uuid() }),
  z.object({ target: z.literal("account") }),
]);

async function must(query: PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await query;
  if (error) throw new Error("query failed");
}

async function requireOwnVisit(service: SupabaseClient, userId: string, visitId: string): Promise<void> {
  const { data, error } = await service.from("visits").select("id")
    .eq("id", visitId).eq("patient_id", userId).maybeSingle();
  if (error) throw new Error("query failed");
  // 남의 진료도 "없음"으로 답해 존재 여부를 알려 주지 않는다.
  if (!data) throw notFound();
}

async function deleteVisit(service: SupabaseClient, visitId: string): Promise<void> {
  // 이 진료의 대화로 만든 질문과, 이 진료를 가리키는 알림과 근거 표시도 함께 지운다.
  await must(service.from("questions").delete().eq("visit_id", visitId).eq("source", "ai"));
  await must(
    service.from("questions").update({ evidence_visit_id: null, evidence_label: null })
      .eq("evidence_visit_id", visitId),
  );
  await must(
    service.from("notifications").delete()
      .in("event_key", [`summary_ready:${visitId}`, `visit_arrived:${visitId}`]),
  );
  await must(service.from("visits").delete().eq("id", visitId));
}

async function deleteAccount(service: SupabaseClient, userId: string): Promise<void> {
  const { data: owned, error } = await service.from("subscriptions")
    .select("id, subscription_members(user_id)").eq("owner_id", userId).maybeSingle();
  if (error) throw new Error("query failed");
  if (owned && owned.subscription_members.some((m) => m.user_id !== userId)) {
    throw new AppError(409, "owner_has_members", "먼저 다른 가족을 구독에서 내보내 주세요");
  }
  await deleteRecordings(service, userId);
  // 프로필과 모든 진료 기록은 auth.users를 지우면 함께 지워진다.
  const { error: deleteError } = await service.auth.admin.deleteUser(userId);
  if (deleteError) throw new Error("delete user failed");
  // 지우는 사이 올라온 파일이 있으면 한 번 더 지운다. 계정은 이미 지워졌으므로 실패해도 되돌리지 않는다.
  await deleteRecordings(service, userId).catch(() => undefined);
}

export const handler = createHandler("delete-data", input, async (request, req) => {
  const { userId } = await requireUser(req);
  const service = serviceClient();
  if (request.target === "account") {
    await deleteAccount(service, userId);
    return json({ ok: true });
  }
  await requireOwnVisit(service, userId, request.visitId);
  // 파일을 먼저 지운다. 실패하면 여기서 오류가 나고 기록은 그대로 남아 다시 시도할 수 있다.
  await deleteRecordings(service, userId, request.visitId);
  if (request.target === "visit") {
    await deleteVisit(service, request.visitId);
  } else {
    await must(
      service.from("visits").update({ audio_path: null, audio_expires_at: null }).eq("id", request.visitId),
    );
  }
  return json({ ok: true });
});

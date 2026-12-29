import type { SupabaseClient } from "../_shared/deps.ts";
import { z } from "../_shared/deps.ts";
import { AppError, forbidden, notFound } from "../_shared/errors.ts";

export const notifyInput = z.object({
  type: z.enum(["visit_arrived", "summary_ready", "question_added", "link_request", "link_accepted"]),
  visitId: z.uuid().optional(),
  linkId: z.uuid().optional(),
  questionId: z.uuid().optional(),
});
export type NotifyInput = z.output<typeof notifyInput>;

export type NotifyEvent = {
  /** 같은 사건은 한 사람에게 한 번만 보낸다. */
  key: string;
  recipients: string[];
  /** 병명, 약, 증상, 병원 이름을 넣지 않는다 (계약 6절 5항). */
  body: string;
  path: string;
};

function required(value: string | undefined): string {
  if (!value) throw new AppError(400, "invalid_input", "요청 내용이 올바르지 않아요");
  return value;
}

// deno-lint-ignore no-explicit-any
async function one(query: PromiseLike<{ data: any; error: unknown }>) {
  const { data, error } = await query;
  if (error) throw new Error("query failed");
  if (!data) throw notFound();
  return data;
}

async function displayName(service: SupabaseClient, userId: string): Promise<string> {
  const profile = await one(
    service.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
  );
  return profile.display_name.trim() || "가족";
}

async function guardians(
  service: SupabaseClient,
  wardId: string,
  scope: "share_arrival" | "share_summary",
): Promise<string[]> {
  const { data, error } = await service.from("family_links").select("guardian_id")
    .eq("ward_id", wardId).eq("status", "accepted").eq(scope, true);
  if (error) throw new Error("query failed");
  return data.map((link) => link.guardian_id);
}

/** 호출자가 이 사건의 당사자인지 확인하고, 받는 사람과 문구를 서버가 정한다. */
export async function resolveEvent(
  service: SupabaseClient,
  callerId: string,
  input: NotifyInput,
): Promise<NotifyEvent> {
  switch (input.type) {
    case "visit_arrived":
    case "summary_ready": {
      const visitId = required(input.visitId);
      const visit = await one(
        service.from("visits").select("patient_id, status").eq("id", visitId).maybeSingle(),
      );
      if (visit.patient_id !== callerId) throw forbidden();
      const name = await displayName(service, callerId);
      if (input.type === "visit_arrived") {
        return {
          key: `visit_arrived:${visitId}`,
          recipients: await guardians(service, callerId, "share_arrival"),
          body: `${name}님이 병원에 도착했어요`,
          path: `/records?patientId=${callerId}`,
        };
      }
      if (visit.status !== "done") {
        throw new AppError(409, "summary_not_ready", "아직 요약이 만들어지지 않았어요");
      }
      return {
        key: `summary_ready:${visitId}`,
        recipients: [callerId, ...await guardians(service, callerId, "share_summary")],
        body: `${name}님의 진료 요약이 도착했어요`,
        path: `/records/${visitId}`,
      };
    }
    case "question_added": {
      const questionId = required(input.questionId);
      const question = await one(
        service.from("questions").select("patient_id, author_id").eq("id", questionId).maybeSingle(),
      );
      if (question.author_id !== callerId) throw forbidden();
      return {
        key: `question_added:${questionId}`,
        recipients: question.patient_id === callerId ? [] : [question.patient_id],
        body: "가족이 물어볼 질문을 추가했어요",
        path: "/questions",
      };
    }
    case "link_request":
    case "link_accepted": {
      const linkId = required(input.linkId);
      const link = await one(
        service.from("family_links")
          .select("guardian_id, ward_id, requested_by, requested_at, status").eq("id", linkId).maybeSingle(),
      );
      if (callerId !== link.guardian_id && callerId !== link.ward_id) throw forbidden();
      const isRequester = link.requested_by === callerId;
      const other = callerId === link.guardian_id ? link.ward_id : link.guardian_id;
      // 해제한 뒤 다시 요청한 것은 새 사건이므로 요청 시각을 함께 쓴다.
      const key = `${input.type}:${linkId}:${link.requested_at}`;
      const path = `/family/link/${linkId}`;
      if (input.type === "link_request") {
        if (!isRequester || link.status !== "pending") throw forbidden();
        const name = await displayName(service, callerId);
        return { key, recipients: [other], body: `${name}님이 가족 연결을 요청했어요`, path };
      }
      if (isRequester || link.status !== "accepted") throw forbidden();
      return { key, recipients: [other], body: "가족 연결이 완료됐어요", path };
    }
  }
}

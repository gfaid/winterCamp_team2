// 두 함수(stt-token, generate-questions)가 함께 쓰는 진료 확인. _shared는 고치지 않으므로 여기 둔다.
import type { SupabaseClient } from "../_shared/deps.ts";
import { AppError, forbidden, notFound } from "../_shared/errors.ts";

export type VisitRow = { patient_id: string; consent: string; status: string };

/** 호출자가 본인이고, 녹음에 동의한 진료 중인 진료인지 확인한다. */
export function assertLiveVisit(visit: VisitRow | null, userId: string): asserts visit is VisitRow {
  if (!visit) throw notFound();
  // 보호자도 RLS로 진료를 읽을 수 있으므로 본인인지 따로 확인한다.
  if (visit.patient_id !== userId) throw forbidden();
  if (visit.consent !== "granted") throw new AppError(403, "consent_required", "녹음에 동의한 뒤에 사용할 수 있어요");
  if (visit.status !== "in_progress") throw new AppError(409, "visit_not_in_progress", "진료 중일 때만 사용할 수 있어요");
}

export async function loadVisit(db: SupabaseClient, visitId: string): Promise<VisitRow | null> {
  const { data, error } = await db.from("visits").select("patient_id, consent, status").eq("id", visitId).maybeSingle();
  if (error) throw new Error("visit query failed");
  return data as VisitRow | null;
}

// 요약에 필요한 DB 읽기와 쓰기. 권한 확인이 끝난 뒤에 service 클라이언트로 부른다.
import type { SupabaseClient } from "../_shared/deps.ts";
import { type Material, materialSchema, type SummaryResult } from "./schema.ts";

const PAGE_SIZE = 1000; // Supabase가 한 번에 돌려주는 최대 줄 수

export type Visit = {
  id: string;
  patient_id: string;
  status: string;
  consent: string;
  manual_note: string;
  started_at: string | null;
  created_at: string;
};

export const VISIT_COLUMNS = "id, patient_id, status, consent, manual_note, started_at, created_at";

/** 진료일은 한국 시간 기준 "YYYY-MM-DD" */
export function toKoreanDate(timestamp: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(timestamp));
}

/** 긴 진료도 빠지지 않게 1000줄씩 나눠 읽는다. */
async function loadSegments(db: SupabaseClient, visitId: string) {
  const rows = [];
  for (let from = 0;; from += PAGE_SIZE) {
    const { data, error } = await db
      .from("transcript_segments")
      .select("seq, speaker, text, start_ms, end_ms")
      .eq("visit_id", visitId)
      .order("seq")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error("load segments");
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

export async function loadMaterial(db: SupabaseClient, visit: Visit): Promise<Material> {
  const { data: asked, error } = await db
    .from("questions")
    .select("text, answer_note")
    .eq("visit_id", visit.id)
    .eq("status", "asked")
    .order("created_at");
  if (error) throw new Error("load questions");

  return materialSchema.parse({
    visitDate: toKoreanDate(visit.started_at ?? visit.created_at),
    // 녹음에 동의한 진료만 대화를 쓴다.
    segments: visit.consent === "granted" ? await loadSegments(db, visit.id) : [],
    manualNote: visit.manual_note,
    askedQuestions: asked.map((q) => ({ text: q.text, answerNote: q.answer_note })),
  });
}

export async function saveSummary(
  db: SupabaseClient,
  visitId: string,
  result: SummaryResult,
): Promise<boolean> {
  const { data, error } = await db.rpc("save_visit_summary", {
    p_visit: visitId,
    p_result: result,
  });
  if (error) throw new Error("save summary");
  return data === true;
}

/** 이미 완료(done)된 진료는 건드리지 않고 상태를 바꾼다. */
export async function setStatus(
  db: SupabaseClient,
  visitId: string,
  status: "processing" | "failed",
): Promise<void> {
  const { error } = await db.from("visits").update({ status }).eq("id", visitId).neq(
    "status",
    "done",
  );
  if (error) throw new Error("set status");
}

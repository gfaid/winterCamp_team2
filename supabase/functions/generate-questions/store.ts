import type { SupabaseClient } from "../_shared/deps.ts";
import type { PastVisit, Question, Store } from "./logic.ts";

type PastVisitRow = {
  id: string;
  started_at: string | null;
  created_at: string;
  hospitals: { name: string } | null;
  visit_summaries:
    | { symptoms: string[]; findings: string[]; tests: string[]; precautions: string[]; lifestyle: string[] }
    | null;
  summary_sentences: { ord: number; text: string }[];
};

const summaryLabels = {
  symptoms: "증상",
  findings: "소견",
  tests: "검사",
  precautions: "주의",
  lifestyle: "생활",
} as const;

export function toPastVisit(row: PastVisitRow): PastVisit {
  const summary = row.visit_summaries;
  const items = summary
    ? Object.entries(summaryLabels).flatMap(([key, label]) => {
      const values = summary[key as keyof typeof summaryLabels];
      return values.length > 0 ? [`${label}: ${values.join(", ")}`] : [];
    })
    : [];
  const sentences = [...row.summary_sentences].sort((a, b) => a.ord - b.ord).map((s) => s.text);
  return {
    visitId: row.id,
    date: row.started_at ?? row.created_at,
    hospitalName: row.hospitals?.name ?? null,
    summary: [...items, ...sentences],
  };
}

function check<T>({ data, error }: { data: T; error: unknown }): T {
  // DB 오류 문구에는 행 내용이 섞일 수 있어 버린다.
  if (error) throw new Error("query failed");
  return data;
}

/**
 * db는 호출자(환자 본인)의 RLS 클라이언트. admin은 RLS가 막는 AI 질문 저장에만 쓴다.
 * 진료 본인 확인을 마친 뒤에만 만든다.
 */
export function createStore(
  db: SupabaseClient,
  admin: () => SupabaseClient,
  patientId: string,
  visitId: string,
): Store {
  return {
    async healthProfile() {
      return check(
        await db.from("health_profiles").select("conditions, medications, allergies, note")
          .eq("user_id", patientId).maybeSingle(),
      );
    },
    async pastVisits() {
      const rows = check(
        await db.from("visits")
          .select(
            "id, started_at, created_at, hospitals(name), visit_summaries(symptoms, findings, tests, precautions, lifestyle), summary_sentences(ord, text)",
          )
          .eq("patient_id", patientId).eq("status", "done").neq("id", visitId)
          .order("created_at", { ascending: false }).limit(5),
      );
      return ((rows ?? []) as unknown as PastVisitRow[]).map(toPastVisit);
    },
    async existingQuestions() {
      const rows = check(
        await db.from("questions").select("text").eq("patient_id", patientId)
          .order("created_at", { ascending: false }).limit(500),
      );
      return (rows ?? []).map((row) => row.text as string);
    },
    async insertQuestions(questions) {
      const rows = check(
        await admin().from("questions")
          .insert(questions.map((question) => ({
            ...question,
            patient_id: patientId,
            visit_id: visitId,
            author_id: null,
            source: "ai",
          })))
          .select("id, text, source, evidence_visit_id, evidence_label"),
      );
      return (rows ?? []) as Question[];
    },
    async setSpeaker(seqs, speaker) {
      check(await db.from("transcript_segments").update({ speaker }).eq("visit_id", visitId).in("seq", seqs));
    },
  };
}

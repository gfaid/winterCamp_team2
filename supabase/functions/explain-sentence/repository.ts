// 요약 문장 읽기와 설명 저장. service 클라이언트로 부른다.
import type { SupabaseClient } from "../_shared/deps.ts";

export type Sentence = {
  id: string;
  visit_id: string;
  text: string;
  segment_seqs: number[];
  explanation: string | null;
};

export async function findSentence(db: SupabaseClient, id: string): Promise<Sentence | null> {
  const { data, error } = await db
    .from("summary_sentences")
    .select("id, visit_id, text, segment_seqs, explanation")
    .eq("id", id)
    .maybeSingle<Sentence>();
  if (error) throw new Error("load sentence");
  return data;
}

/** 먼저 저장된 설명을 덮어쓰지 않고, 최종으로 저장돼 있는 설명을 돌려준다. */
export async function saveExplanation(
  db: SupabaseClient,
  id: string,
  explanation: string,
): Promise<string> {
  const { error } = await db
    .from("summary_sentences")
    .update({ explanation })
    .eq("id", id)
    .is("explanation", null);
  if (error) throw new Error("save explanation");
  return (await findSentence(db, id))?.explanation ?? explanation;
}

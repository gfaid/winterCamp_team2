// 백그라운드 작업의 순서: 자료 읽기 → 요약 → 저장 → 알림
// DB와 LLM은 밖에서 넣어 주므로, 테스트에서는 가짜를 쓸 수 있다.
import type { Material, SummaryResult } from "./schema.ts";
import { type AskLlm, summarize } from "./summarize.ts";

export type JobDeps = {
  loadMaterial: () => Promise<Material>;
  askLlm: AskLlm;
  /** 이번 호출이 실제로 저장했으면 true */
  save: (result: SummaryResult) => Promise<boolean>;
  markFailed: () => Promise<void>;
  notify: () => Promise<void>;
  /** 진료 내용 없이 오류 종류만 남긴다. */
  report: (stage: string, error: unknown) => void;
};

export async function runSummaryJob(deps: JobDeps): Promise<void> {
  let saved: boolean;
  try {
    saved = await deps.save(await summarize(await deps.loadMaterial(), deps.askLlm));
  } catch (error) {
    deps.report("summary", error);
    await deps.markFailed().catch((e) => deps.report("mark_failed", e));
    return;
  }
  if (!saved) return; // 다른 요청이 이미 저장함 → 알림도 그쪽에서 보냄

  // 알림이 실패해도 저장된 요약은 그대로 둔다.
  await deps.notify().catch((e) => deps.report("notify", e));
}

// POST summarize-visit { visitId } → 202 { status: "processing" }
import { requireUser, serviceClient } from "../_shared/auth.ts";
import { z } from "../_shared/deps.ts";
import { AppError, forbidden, notFound } from "../_shared/errors.ts";
import { createHandler, json } from "../_shared/http.ts";
import { runSummaryJob } from "./job.ts";
import { askSummaryLlm } from "./llm.ts";
import { sendSummaryReady } from "./notify.ts";
import { loadMaterial, saveSummary, setStatus, type Visit, VISIT_COLUMNS } from "./repository.ts";

// Supabase Edge Runtime이 제공: 응답을 보낸 뒤에도 작업이 끝날 때까지 함수를 유지한다.
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const accepted = () => json({ status: "processing" }, 202);

Deno.serve(
  createHandler("summarize-visit", z.object({ visitId: z.uuid() }), async ({ visitId }, req) => {
    const { userId, db, authorization } = await requireUser(req);

    const { data: visit, error } = await db
      .from("visits")
      .select(VISIT_COLUMNS)
      .eq("id", visitId)
      .maybeSingle<Visit>();
    if (error) throw new Error("load visit");
    if (!visit) throw notFound();
    // 보호자도 RLS로 진료를 볼 수 있으므로, 본인인지 따로 확인한다.
    if (visit.patient_id !== userId) throw forbidden();

    if (visit.status === "done") return accepted(); // 이미 끝남: 아무것도 다시 하지 않음
    if (visit.status !== "processing" && visit.status !== "failed") {
      throw new AppError(409, "visit_not_ended", "진료가 끝난 뒤에 정리할 수 있어요");
    }

    const service = serviceClient();
    await setStatus(service, visitId, "processing"); // 재시도면 failed → processing

    EdgeRuntime.waitUntil(runSummaryJob({
      loadMaterial: () => loadMaterial(service, visit),
      askLlm: askSummaryLlm,
      save: (result) => saveSummary(service, visitId, result),
      markFailed: () => setStatus(service, visitId, "failed"),
      notify: () => sendSummaryReady(visitId, authorization),
      report: (stage, e) => {
        // 진료 내용이 섞이지 않도록 단계와 오류 종류만 남긴다.
        // eslint-disable-next-line no-console
        console.error(`[summarize-visit] ${stage} ${e instanceof Error ? e.name : "unknown"}`);
      },
    }));
    return accepted();
  }),
);

// POST explain-sentence { sentenceId } → { explanation }
import { requireUser, serviceClient } from "../_shared/auth.ts";
import { z } from "../_shared/deps.ts";
import { AppError, forbidden, notFound } from "../_shared/errors.ts";
import { createHandler, json } from "../_shared/http.ts";
import { loadMaterial, type Visit, VISIT_COLUMNS } from "../summarize-visit/repository.ts";
import { buildContext } from "./context.ts";
import { explain, ExplanationError } from "./explain.ts";
import { askExplainLlm } from "./llm.ts";
import { findSentence, saveExplanation } from "./repository.ts";

Deno.serve(
  createHandler(
    "explain-sentence",
    z.object({ sentenceId: z.uuid() }),
    async ({ sentenceId }, req) => {
      const { db } = await requireUser(req);
      const service = serviceClient();

      const sentence = await findSentence(service, sentenceId);
      if (!sentence) throw notFound();
      const { data: visit, error } = await service
        .from("visits")
        .select(VISIT_COLUMNS)
        .eq("id", sentence.visit_id)
        .single<Visit>();
      if (error) throw new Error("load visit");

      // 본인이거나 요약 공유를 허락받은 보호자만. (호출자의 JWT로 확인)
      const { data: allowed, error: checkError } = await db.rpc("can_view", {
        p_patient: visit.patient_id,
        p_scope: "summary",
      });
      if (checkError) throw new Error("check permission");
      if (allowed !== true) throw forbidden();

      // 한 번 만든 설명은 다시 만들지 않는다.
      if (sentence.explanation) return json({ explanation: sentence.explanation });

      const context = buildContext(sentence, await loadMaterial(service, visit));
      const explanation = await explain(context, askExplainLlm).catch((e) => {
        if (!(e instanceof ExplanationError)) throw e;
        throw new AppError(
          502,
          "explanation_unavailable",
          "설명을 만들지 못했어요. 다시 눌러 주세요",
        );
      });
      // 응답에는 설명만 담는다. 대화 원문은 넣지 않는다.
      return json({ explanation: await saveExplanation(service, sentenceId, explanation) });
    },
  ),
);

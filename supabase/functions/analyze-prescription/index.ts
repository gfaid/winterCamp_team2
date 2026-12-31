// POST analyze-prescription { rows: [{ id, text }], image?: { mediaType, data } } → { medicines }
// 처방전 글자, 사진, 약 목록은 저장하거나 로그에 남기지 않는다.
import { requireUser } from "../_shared/auth.ts";
import { AppError } from "../_shared/errors.ts";
import { createHandler, json } from "../_shared/http.ts";
import { AnalysisError, analyze } from "./analyze.ts";
import { askAnalyzeLlm } from "./llm.ts";
import { requestSchema } from "./schema.ts";

Deno.serve(
  createHandler("analyze-prescription", requestSchema, async ({ rows, image }, req) => {
    await requireUser(req);
    const medicines = await analyze(rows, askAnalyzeLlm, image).catch((e) => {
      if (!(e instanceof AnalysisError)) throw e;
      throw new AppError(
        502,
        "analysis_unavailable",
        "처방전을 정리하지 못했어요. 다시 시도해 주세요",
      );
    });
    return json({ medicines });
  }),
);

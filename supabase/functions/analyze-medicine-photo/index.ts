// POST analyze-medicine-photo { image: { mediaType, data }, usage? } → { medicines, unreadable }
// 약봉투와 처방전의 사진, 약 목록은 저장하거나 로그에 남기지 않는다.
import { requireUser } from "../_shared/auth.ts";
import { AppError } from "../_shared/errors.ts";
import { createHandler, json } from "../_shared/http.ts";
import { AnalysisError, analyzePhoto } from "./analyze.ts";
import { askPhotoLlm } from "./llm.ts";
import { requestSchema } from "./schema.ts";

Deno.serve(
  createHandler("analyze-medicine-photo", requestSchema, async (input, req) => {
    await requireUser(req);
    const result = await analyzePhoto(input, askPhotoLlm).catch((e) => {
      if (!(e instanceof AnalysisError)) throw e;
      throw new AppError(
        502,
        "analysis_unavailable",
        "약 이름을 정리하지 못했어요. 다시 시도해 주세요",
      );
    });
    return json(result);
  }),
);

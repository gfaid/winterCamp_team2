import { requireUser, serviceClient } from "../_shared/auth.ts";
import { createHandler, json } from "../_shared/http.ts";
import { callLLM } from "../_shared/llm.ts";
import { assertLiveVisit, loadVisit } from "../stt-token/access.ts";
import { generateQuestions, requestSchema } from "./logic.ts";
import { createStore } from "./store.ts";

Deno.serve(createHandler("generate-questions", requestSchema, async ({ visitId, recentSegments }, req) => {
  const { userId, db } = await requireUser(req);
  assertLiveVisit(await loadVisit(db, visitId), userId);
  const store = createStore(db, serviceClient, userId, visitId);
  return json({ questions: await generateQuestions(recentSegments, store, (request) => callLLM(request)) });
}));

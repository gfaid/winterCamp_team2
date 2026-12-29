import { requireUser } from "../_shared/auth.ts";
import { z } from "../_shared/deps.ts";
import { createHandler, json } from "../_shared/http.ts";
import { assertLiveVisit, loadVisit } from "./access.ts";
import { issueSttToken } from "./soniox.ts";

Deno.serve(createHandler("stt-token", z.object({ visitId: z.uuid() }), async ({ visitId }, req) => {
  const { userId, db } = await requireUser(req);
  assertLiveVisit(await loadVisit(db, visitId), userId);
  return json(await issueSttToken({
    apiKey: Deno.env.get("SONIOX_API_KEY"),
    model: Deno.env.get("SONIOX_MODEL"),
  }));
}));

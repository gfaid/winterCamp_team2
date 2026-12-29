import { serviceClient } from "../_shared/auth.ts";
import { z } from "../_shared/deps.ts";
import { AppError, unauthorized } from "../_shared/errors.ts";
import { createHandler, json } from "../_shared/http.ts";
import { deleteRecordings } from "../_shared/recordings.ts";

const BATCH = 100;

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** 걸린 시간으로 비밀값을 짐작할 수 없게 비교한다. */
async function requireCronSecret(req: Request): Promise<void> {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret) throw unauthorized();
  const [given, expected] = await Promise.all([
    sha256(req.headers.get("Authorization") ?? ""),
    sha256(`Bearer ${secret}`),
  ]);
  if (given.reduce((diff, byte, i) => diff | (byte ^ expected[i]!), 0) !== 0) throw unauthorized();
}

export const handler = createHandler("purge-audio", z.unknown(), async (_input, req) => {
  await requireCronSecret(req);
  const service = serviceClient();
  const now = new Date().toISOString();
  let purged = 0;
  let failed = 0;
  // id 순서로 한 번씩만 훑는다. 실패한 진료는 건너뛰고 다음 날 다시 시도한다.
  let lastId = "00000000-0000-0000-0000-000000000000";

  for (;;) {
    const { data: visits, error } = await service.from("visits").select("id, patient_id")
      .not("audio_path", "is", null).lt("audio_expires_at", now)
      .gt("id", lastId).order("id").limit(BATCH);
    if (error) throw new Error("query failed");
    for (const visit of visits) {
      lastId = visit.id;
      try {
        await deleteRecordings(service, visit.patient_id, visit.id);
        const { error: updateError } = await service.from("visits")
          .update({ audio_path: null, audio_expires_at: null }).eq("id", visit.id);
        if (updateError) throw new Error("update failed");
        purged++;
      } catch {
        failed++;
      }
    }
    if (visits.length < BATCH) break;
  }

  if (failed > 0) {
    throw new AppError(502, "purge_incomplete", `${purged}개를 지웠고 ${failed}개는 지우지 못했어요`);
  }
  return json({ purged });
});

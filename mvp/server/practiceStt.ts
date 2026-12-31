// 받아쓰기 서비스를 아직 연결하지 않아, 가상 진료 대화를 들려주는 연습용 열쇠를 준다 (web/practice.js).
// 녹음을 허락한 본인의 진행 중인 진료인지는 실제와 똑같이 확인한다.
import { requireUser } from '../../supabase/functions/_shared/auth.ts';
import { z } from '../../supabase/functions/_shared/deps.ts';
import { createHandler, json } from '../../supabase/functions/_shared/http.ts';
import { assertLiveVisit, loadVisit } from '../../supabase/functions/stt-token/access.ts';

const TEN_MINUTES = 600_000;

Deno.serve(
  createHandler('stt-token', z.object({ visitId: z.uuid() }), async ({ visitId }, req) => {
    const { userId, db } = await requireUser(req);
    assertLiveVisit(await loadVisit(db, visitId), userId);
    return json({
      apiKey: `practice-${visitId}`,
      expiresAt: new Date(Date.now() + TEN_MINUTES).toISOString(),
      model: 'practice',
    });
  }),
);

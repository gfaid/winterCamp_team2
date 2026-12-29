import { requireUser, serviceClient } from "../_shared/auth.ts";
import { createHandler, json } from "../_shared/http.ts";
import { notifyInput, resolveEvent } from "./events.ts";
import { checkReceipts, type PushOptions, sendPush } from "./push.ts";

// Supabase Edge 런타임에만 있는 기능: 응답을 보낸 뒤에도 작업을 끝까지 한다.
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void } | undefined;

async function inBackground(task: Promise<unknown>): Promise<void> {
  const safe = task.catch(() => undefined);
  if (typeof EdgeRuntime === "undefined") await safe;
  else EdgeRuntime.waitUntil(safe);
}

/** `sent`는 이번 요청으로 새로 알림을 받은 사람 수다. 이미 보낸 사건이면 0. */
export const createNotifyHandler = (options: PushOptions = {}) =>
  createHandler("notify", notifyInput, async (input, req) => {
    const { userId } = await requireUser(req);
    const service = serviceClient();
    const event = await resolveEvent(service, userId, input);
    if (event.recipients.length === 0) return json({ sent: 0 });

    const { data: created, error } = await service.from("notifications").upsert(
      event.recipients.map((recipient) => ({
        user_id: recipient,
        type: input.type,
        title: "CareMate",
        body: event.body,
        data: { path: event.path },
        event_key: event.key,
      })),
      { onConflict: "user_id,event_key", ignoreDuplicates: true },
    ).select("user_id");
    if (error) throw new Error("insert failed");

    if (created.length > 0) {
      const { data: tokens } = await service.from("push_tokens").select("token")
        .in("user_id", created.map((row) => row.user_id));
      await inBackground(
        sendPush(
          service,
          (tokens ?? []).map(({ token }) => ({ to: token, body: event.body, path: event.path })),
          options,
        ).then(() => checkReceipts(service, options)),
      );
    }
    return json({ sent: created.length });
  });

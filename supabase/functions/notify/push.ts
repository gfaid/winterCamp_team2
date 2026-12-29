import type { SupabaseClient } from "../_shared/deps.ts";

const EXPO_API = "https://exp.host/--/api/v2/push";
const MAX_MESSAGES = 100;
const MAX_RECEIPTS = 1000;
const RETRY_DELAYS_MS = [1000, 3000];

export type PushMessage = { to: string; body: string; path: string };
export type PushOptions = { fetch?: typeof fetch; retryDelaysMs?: number[] };

type Result = { status: "ok" | "error"; id?: string; details?: { error?: string } };

/** 429와 5xx, 통신 오류만 간격을 늘려 다시 시도한다. 끝내 실패하면 null. */
async function post(endpoint: string, body: unknown, options: PushOptions): Promise<unknown> {
  const delays = options.retryDelaysMs ?? RETRY_DELAYS_MS;
  for (let attempt = 0;; attempt++) {
    const response = await (options.fetch ?? fetch)(`${EXPO_API}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (response?.ok) return ((await response.json().catch(() => null)) as { data?: unknown } | null)?.data ?? null;
    await response?.body?.cancel();
    const retryable = !response || response.status === 429 || response.status >= 500;
    const delay = delays[attempt];
    if (!retryable || delay === undefined) return null;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

async function deleteTokens(service: SupabaseClient, tokens: string[]): Promise<void> {
  if (tokens.length > 0) await service.from("push_tokens").delete().in("token", tokens);
}

const isGone = (result: Result | undefined) => result?.details?.error === "DeviceNotRegistered";

/** Expo Push로 보낸다. 더 이상 유효하지 않은 토큰은 지우고, 접수 번호를 남긴다. */
export async function sendPush(
  service: SupabaseClient,
  messages: PushMessage[],
  options: PushOptions = {},
): Promise<void> {
  for (let i = 0; i < messages.length; i += MAX_MESSAGES) {
    const chunk = messages.slice(i, i + MAX_MESSAGES);
    const data = await post(
      "send",
      chunk.map(({ to, body, path }) => ({
        to,
        title: "CareMate",
        body,
        data: { path },
        sound: "default",
        priority: "high",
        channelId: "default",
      })),
      options,
    );
    if (!Array.isArray(data)) continue;
    const tickets = data as Result[];
    await deleteTokens(service, chunk.filter((_, n) => isGone(tickets[n])).map((m) => m.to));
    const accepted = chunk.flatMap((m, n) => {
      const ticket = tickets[n];
      return ticket?.status === "ok" && ticket.id ? [{ id: ticket.id, token: m.to }] : [];
    });
    if (accepted.length > 0) await service.from("push_tickets").upsert(accepted, { ignoreDuplicates: true });
  }
}

/** 보낸 지 15분이 지난 알림의 전달 결과를 확인해, 못 쓰는 토큰을 지운다. */
export async function checkReceipts(service: SupabaseClient, options: PushOptions = {}): Promise<void> {
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  // Expo는 결과를 24시간만 보관한다.
  await service.from("push_tickets").delete().lt("created_at", minutesAgo(24 * 60));
  const { data: tickets } = await service.from("push_tickets").select("id, token")
    .lt("created_at", minutesAgo(15)).limit(MAX_RECEIPTS);
  if (!tickets?.length) return;
  const receipts = await post("getReceipts", { ids: tickets.map((t) => t.id) }, options) as
    | Record<string, Result>
    | null;
  if (!receipts) return;
  const done = tickets.filter((t) => receipts[t.id]);
  await service.from("push_tickets").delete().in("id", done.map((t) => t.id));
  await deleteTokens(service, done.filter((t) => isGone(receipts[t.id])).map((t) => t.token));
}

import { AppError } from "../_shared/errors.ts";

const ENDPOINT = "https://api.soniox.com/v1/auth/temporary-api-key";
const DEFAULT_MODEL = "stt-rt-v6";
const EXPIRES_IN_SECONDS = 600;

export type SttToken = { apiKey: string; expiresAt: string; model: string };

const unavailable = () => new AppError(502, "stt_unavailable", "받아쓰기를 시작하지 못했어요. 잠시 후 다시 시도해 주세요");

/** 앱이 Soniox에 직접 접속할 때 쓰는 임시 키를 받는다. 원래 키는 서버 밖으로 나가지 않는다. */
export async function issueSttToken(
  options: { apiKey: string | undefined; model?: string; fetch?: typeof fetch },
): Promise<SttToken> {
  if (!options.apiKey) throw new AppError(502, "stt_not_configured", "받아쓰기를 지금 사용할 수 없어요");
  let body: unknown;
  try {
    const response = await (options.fetch ?? fetch)(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ usage_type: "transcribe_websocket", expires_in_seconds: EXPIRES_IN_SECONDS }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw unavailable();
    }
    body = await response.json();
  } catch {
    throw unavailable();
  }
  const { api_key, expires_at } = (body ?? {}) as { api_key?: unknown; expires_at?: unknown };
  if (typeof api_key !== "string" || !api_key || typeof expires_at !== "string") throw unavailable();
  return { apiKey: api_key, expiresAt: expires_at, model: options.model || DEFAULT_MODEL };
}

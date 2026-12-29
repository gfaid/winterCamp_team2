import { z } from "./deps.ts";
import { AppError } from "./errors.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

function errorResponse(error: unknown, name: string): Response {
  if (error instanceof AppError) {
    return json({ error: { code: error.code, message: error.message } }, error.status);
  }
  // 오류 내용에 진료 정보가 섞일 수 있으므로 종류만 남긴다 (계약 6절 7항).
  // eslint-disable-next-line no-console
  console.error(`[${name}] ${error instanceof Error ? error.name : "unknown"}`);
  return json({ error: { code: "internal", message: "잠시 후 다시 시도해 주세요" } }, 500);
}

/**
 * POST 전용 핸들러를 만든다. CORS, 입력 검증, 오류 형식을 한곳에서 처리한다.
 * 로그인 확인은 handler 안에서 requireUser()로 한다.
 */
export function createHandler<S extends z.ZodType>(
  name: string,
  schema: S,
  handler: (input: z.output<S>, req: Request) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    try {
      if (req.method !== "POST") throw new AppError(405, "method_not_allowed", "POST로 요청해 주세요");
      const parsed = schema.safeParse(await req.json().catch(() => undefined));
      if (!parsed.success) throw new AppError(400, "invalid_input", "요청 내용이 올바르지 않아요");
      return await handler(parsed.data, req);
    } catch (error) {
      return errorResponse(error, name);
    }
  };
}

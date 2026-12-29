import { createClient, type SupabaseClient } from "./deps.ts";
import { unauthorized } from "./errors.ts";

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`missing env ${name}`);
  return value;
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export type Caller = {
  userId: string;
  /** 호출자의 권한(RLS)으로 동작하는 클라이언트. 기본으로 이것을 쓴다. */
  db: SupabaseClient;
  /** `Bearer ...` 그대로. 다른 Edge Function에 JWT를 전달할 때 쓴다. */
  authorization: string;
};

/** 로그인 JWT를 Auth 서버에서 확인한다. 토큰이 없거나 틀리면 401. */
export async function requireUser(req: Request): Promise<Caller> {
  const authorization = req.headers.get("Authorization") ?? "";
  const token = /^Bearer (.+)$/i.exec(authorization)?.[1];
  if (!token) throw unauthorized();

  const db = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_ANON_KEY"), {
    ...noSession,
    global: { headers: { Authorization: authorization } },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw unauthorized();
  return { userId: data.user.id, db, authorization };
}

/** RLS를 건너뛰는 클라이언트. 반드시 호출자의 권한을 먼저 확인한 뒤에만 쓴다. */
export function serviceClient(): SupabaseClient {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), noSession);
}

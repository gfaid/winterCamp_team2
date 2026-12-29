// 로컬 Supabase에 실제로 연결하는 테스트 도우미. 실행: npm run test:integration
import { createClient, type SupabaseClient } from "../../functions/_shared/deps.ts";

const url = Deno.env.get("SUPABASE_URL")!;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url ?? "")) {
  throw new Error("통합 테스트는 로컬 Supabase에서만 실행합니다");
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, noSession);

export type TestUser = { id: string; name: string; token: string; db: SupabaseClient };

const created: string[] = [];

export async function newUser(name: string): Promise<TestUser> {
  const email = `${crypto.randomUUID()}@integration.test`;
  const password = crypto.randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) throw error;
  created.push(data.user.id);
  const db = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, noSession);
  const session = await db.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  return { id: data.user.id, name, token: session.data.session.access_token, db };
}

/** 만든 사람과 파일을 모두 지운다. */
export async function cleanUp(): Promise<void> {
  for (const id of created.splice(0)) {
    const { data } = await admin.storage.from("recordings").list(id);
    if (data?.length) await admin.storage.from("recordings").remove(data.map((f) => `${id}/${f.name}`));
    await admin.auth.admin.deleteUser(id);
  }
}

/** 오류가 나면 바로 멈춘다. */
export async function ok<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

export async function family(size: number, names: string[]): Promise<TestUser[]> {
  const users: TestUser[] = [];
  for (const name of names) users.push(await newUser(name));
  await ok(users[0]!.db.rpc("create_subscription", { max_members: size }));
  for (const user of users.slice(1)) {
    const [invite] = await ok(users[0]!.db.rpc("create_invite"));
    await ok(user.db.rpc("join_subscription", { code: invite.code }));
  }
  return users;
}

export async function connect(guardian: TestUser, ward: TestUser): Promise<string> {
  const linkId = await ok(
    guardian.db.rpc("request_link", { other_id: ward.id, my_role: "guardian", relation: "child_of" }),
  );
  await ok(ward.db.rpc("respond_link", { link_id: linkId, accept: true }));
  return linkId;
}

export function request(body: unknown, token?: string): Request {
  return new Request("http://localhost/fn", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });
}

export async function call(
  handler: (req: Request) => Promise<Response>,
  body: unknown,
  token?: string,
): Promise<{ status: number; body: { sent?: number; ok?: boolean; purged?: number; error?: { code: string } } }> {
  const response = await handler(request(body, token));
  return { status: response.status, body: await response.json() };
}

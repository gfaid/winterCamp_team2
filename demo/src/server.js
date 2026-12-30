// 앱과 서버 함수가 보내는 요청을 브라우저 안에서 처리한다. 밖으로는 아무것도 보내지 않는다.
import loadFunctions from 'demo:functions';

import { asAdmin } from './db';
import { allow, functions as extraFunctions, onLogin, storage } from './extension';
import { rest } from './rest';
import { startVisit } from './sockets';

export const ORIGIN = 'https://demo.caremate.invalid';
const HOUR = 3600;

const encode = (value) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
const decode = (part) =>
  JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)),
    ),
  );
const now = () => Math.floor(Date.now() / 1000);
const token = (claims) =>
  `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...claims, exp: now() + 24 * HOUR })}.${encode('demo')}`;

export const ANON_KEY = 'demo-anon';
const SERVICE_KEY = token({ role: 'service_role' });

export function claimsOf(headers) {
  const [, value] = /^Bearer (.+)$/.exec(headers.get('authorization') ?? '') ?? [];
  try {
    return decode(value.split('.')[1]);
  } catch {
    return { role: 'anon' };
  }
}

const userBody = (user) => ({
  id: user.id,
  aud: 'authenticated',
  role: 'authenticated',
  email: user.email,
  email_confirmed_at: user.created_at,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  created_at: user.created_at,
  updated_at: user.created_at,
});
const session = (user, claims) => ({
  access_token: token({
    sub: user.id,
    email: user.email,
    role: 'authenticated',
    aud: 'authenticated',
    session_id: user.id,
    ...claims,
  }),
  token_type: 'bearer',
  expires_in: 24 * HOUR,
  expires_at: now() + 24 * HOUR,
  // 다른 사람 대신 쓰는 토큰은 새로 받을 수 없다.
  refresh_token: claims ? 'none' : user.id,
  user: userBody(user),
});
const sessionFor = async (id, claims) => session(await userById(id), claims);
const authError = (status, code) => ({
  status,
  body: { code: status, error_code: code, msg: code },
});
const userById = async (id) =>
  (await asAdmin('select id, email, created_at from auth.users where id = $1', [id]))[0];

async function auth(method, url, headers, body) {
  const action = url.pathname.replace('/auth/v1/', '');
  if (action === 'token' && url.searchParams.get('grant_type') === 'password') {
    const [user] = await asAdmin(
      'select id, email, created_at from auth.users where email = lower($1) and encrypted_password = $2',
      [body.email, `demo:${body.password}`],
    );
    if (!user) return authError(400, 'invalid_credentials');
    await onLogin();
    return { status: 200, body: session(user) };
  }
  if (action === 'token') {
    const user = body.refresh_token === 'none' ? null : await userById(body.refresh_token);
    return user ? { status: 200, body: session(user) } : authError(400, 'refresh_token_not_found');
  }
  if (action === 'signup') {
    if (!/^\S+@\S+\.\S+$/.test(body.email)) return authError(400, 'validation_failed');
    const [user] = await asAdmin(
      `insert into auth.users (email, encrypted_password, aud, role, raw_user_meta_data)
       values (lower($1), $2, 'authenticated', 'authenticated', '{}') on conflict (email) do nothing
       returning id, email, created_at`,
      [body.email, `demo:${body.password}`],
    );
    return user ? { status: 200, body: session(user) } : authError(422, 'user_already_exists');
  }
  if (action === 'user') {
    const user = await userById(claimsOf(headers).sub ?? null);
    return user ? { status: 200, body: userBody(user) } : authError(403, 'user_not_found');
  }
  if (
    action.startsWith('admin/users/') &&
    method === 'DELETE' &&
    claimsOf(headers).role === 'service_role'
  ) {
    await asAdmin('delete from auth.users where id = $1', [action.slice('admin/users/'.length)]);
    return { status: 200, body: {} };
  }
  return action === 'logout' ? { status: 204 } : authError(404, 'not_found');
}

const reply = ({ status, body, headers }) =>
  new Response(body === undefined || status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

let functions;

/** 데모가 준비한 파일(extension)이 없으면 파일은 늘 없고 목록은 비어 있다. */
async function storageReply(request, url) {
  if (!storage) {
    return reply(request.method === 'HEAD' ? { status: 404 } : { status: 200, body: [] });
  }
  const claims = claimsOf(request.headers);
  const [, action, path] =
    /^\/storage\/v1\/object\/(?:(sign|list|info)\/)?recordings\/?(.*)$/.exec(
      decodeURI(url.pathname),
    ) ?? [];
  if (action === 'list') {
    const { prefix } = await request.json();
    return reply({ status: 200, body: storage.list(prefix).map((name) => ({ name, id: name })) });
  }
  if (request.method === 'DELETE') {
    storage.remove((await request.json()).prefixes);
    return reply({ status: 200, body: [] });
  }
  if (action || request.method === 'HEAD' || request.method === 'GET') {
    if (!(await storage.exists(path, claims))) {
      return reply({
        status: 404,
        body: { statusCode: '404', error: 'not_found', message: 'Object not found' },
      });
    }
    return reply({
      status: 200,
      body: { signedURL: `/object/sign/recordings/${path}?token=demo`, name: path, id: path },
    });
  }
  await storage.upload(path, await request.blob());
  return reply({ status: 200, body: { Key: `recordings/${path}`, Id: path } });
}

async function handle(request) {
  const url = new URL(request.url);
  if (url.hostname === 'api.soniox.com') {
    return reply({
      status: 201,
      body: { api_key: 'demo', expires_at: new Date(Date.now() + 600_000).toISOString() },
    });
  }
  if (url.pathname.startsWith('/storage/v1/')) return storageReply(request, url);
  const raw =
    request.method === 'GET' || request.method === 'HEAD' ? '' : await request.clone().text();
  const body = raw ? JSON.parse(raw) : undefined;
  if (!(await allow(claimsOf(request.headers), url.pathname, body)))
    return reply({ status: 403, body: { message: 'not allowed' } });
  if (url.pathname.startsWith('/auth/v1/'))
    return reply(await auth(request.method, url, request.headers, body));
  if (url.pathname.startsWith('/rest/v1/')) {
    return reply(await rest(claimsOf(request.headers), request.method, url, request.headers, body));
  }
  if (url.pathname.startsWith('/functions/v1/')) {
    const name = url.pathname.slice('/functions/v1/'.length);
    if (name === 'stt-token') startVisit(body.visitId);
    if (functions[name]) return functions[name](request);
    if (extraFunctions[name]) {
      return reply({
        status: 200,
        body: await extraFunctions[name](body, claimsOf(request.headers), { sessionFor }),
      });
    }
  }
  return reply({ status: 404, body: { message: 'not found' } });
}

export async function startServer() {
  const environment = {
    SUPABASE_URL: ORIGIN,
    SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    LLM_API_KEY: 'demo',
    SONIOX_API_KEY: 'demo',
  };
  let current;
  globalThis.Deno = {
    env: { get: (name) => environment[name] },
    serve: (handler) => (current = handler),
  };
  globalThis.EdgeRuntime = { waitUntil: () => undefined };

  const original = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const target = typeof input === 'string' ? input : (input.url ?? String(input));
    if (!target.startsWith(ORIGIN) && !target.startsWith('https://api.soniox.com/'))
      return original(input, init);
    return handle(new Request(input, init));
  };

  functions = {};
  for (const [name, load] of Object.entries(loadFunctions)) {
    await load();
    functions[name] = current;
  }
}

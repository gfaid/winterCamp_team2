// 가입, 로그인, 토큰. 앱은 Supabase Auth에 하듯이 부른다.
import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as scryptWithCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

import { get, run, SERVER, transaction } from './db';

const scrypt = promisify(scryptWithCallback);
const HOUR = 3600;
/** 프로필을 넘겨받은 토큰은 새로 받을 수 없어 길게 준다. 요청마다 보호자인지 다시 확인한다. */
const GUARDIAN_HOURS = 12;
const MIN_PASSWORD = 8;
const TRIES = 10;
const TRY_MS = 10 * 60_000;

export const ANON_KEY = 'caremate-mvp';

// ───────────── 비밀번호와 토큰 ─────────────

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}:${(await scrypt(password, salt, 32)).toString('base64')}`;
}

async function matches(password, stored) {
  const [salt, hash] = stored.split(':').map((part) => Buffer.from(part, 'base64'));
  return timingSafeEqual(await scrypt(password, salt, 32), hash);
}

/** 가입하지 않은 이메일도 같은 시간이 걸리게 견줄 값 */
const NOBODY = await hashPassword(randomBytes(16).toString('hex'));

let secret;
/** 토큰에 서명하는 비밀값. 처음 켤 때 만들어 데이터 파일에 둔다. */
export function loadSecret() {
  secret =
    get("select value from settings where key = 'secret'")?.value ??
    get(
      "insert into settings (key, value) values ('secret', ?) returning value",
      randomBytes(32).toString('base64'),
    ).value;
}

const sign = (content) => createHmac('sha256', secret).update(content).digest();
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);

export function createToken(claims, seconds = HOUR) {
  const content = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...claims, exp: now() + seconds })}`;
  return `${content}.${sign(content).toString('base64url')}`;
}

const ANONYMOUS = { role: 'anon' };

/** 서명이 맞고 기간이 남은 토큰만 믿는다. 로그인하지 않았으면 anon, 못 쓰는 토큰이면 null */
export function readToken(token) {
  if (!token || token === ANON_KEY) return ANONYMOUS;
  const [head, content, signature] = token.split('.');
  if (!head || !content || !signature) return null;
  const expected = sign(`${head}.${content}`);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const claims = JSON.parse(Buffer.from(content, 'base64url').toString());
  return claims.exp > now() ? claims : null;
}

export const claimsOf = (headers) =>
  readToken(/^Bearer (.+)$/i.exec(headers.authorization ?? '')?.[1]);

// ───────────── 로그인 상태 ─────────────

const digest = (token) => createHash('sha256').update(token).digest('hex');
const COLUMNS = 'id, email, created_at';
const userById = (id) => get(`select ${COLUMNS} from users where id = ?`, id ?? null);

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

function session(user, refreshToken, claims = {}, seconds = HOUR) {
  const identity = { sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated' };
  const session_id = digest(refreshToken);
  return {
    access_token: createToken({ ...identity, session_id, ...claims }, seconds),
    token_type: 'bearer',
    expires_in: seconds,
    expires_at: now() + seconds,
    refresh_token: refreshToken,
    user: userBody(user),
  };
}

function startSession(user) {
  const token = randomBytes(32).toString('base64url');
  run('insert into sessions (token_hash, user_id) values (?, ?)', digest(token), user.id);
  return session(user, token);
}

export async function createUser({ id = null, email, password, name = '' }) {
  const hash = await hashPassword(password);
  return transaction(SERVER, () => {
    const user = get(
      `insert into users (id, email, password_hash) values (coalesce(?, uuid()), ?, ?)
       on conflict (email) do nothing returning ${COLUMNS}`,
      id,
      email.trim().toLowerCase(),
      hash,
    );
    if (!user) return null;
    run('insert into profiles (id, display_name) values (?, ?)', user.id, name);
    run('insert into health_profiles (user_id) values (?)', user.id);
    return user;
  });
}

const isGuardianOf = (guardian, ward) =>
  get(
    `select 1 from family_links where guardian_id = ? and ward_id = ? and status = 'accepted'`,
    guardian,
    ward,
  ) !== undefined;

/** 보호자가 피보호자 프로필로 넘어간다. 넘어간 프로필에서 또 넘어갈 수는 없다. */
export function actAs(claims, wardId) {
  if (typeof wardId !== 'string' || claims.act || !isGuardianOf(claims.sub, wardId)) {
    return { session: null };
  }
  const guardian = { act: { sub: claims.sub } };
  return { session: session(userById(wardId), 'none', guardian, GUARDIAN_HOURS * HOUR) };
}

/** 요청마다 다시 확인해, 보호자가 바뀌면 바로 막는다. 계정은 본인만 지울 수 있다. */
export function allowed(claims, path, body) {
  if (!claims.act) return true;
  if (path === '/functions/v1/delete-data' && body?.target === 'account') return false;
  return isGuardianOf(claims.act.sub, claims.sub);
}

// ───────────── 요청 ─────────────

const failure = (status, code) => ({ status, body: { code: status, error_code: code, msg: code } });

/** 비밀번호를 마구 넣어 보지 못하게 한다. */
const failures = new Map();
function tooMany(email) {
  const recent = (failures.get(email) ?? []).filter((time) => time > Date.now() - TRY_MS);
  if (recent.length > 0) failures.set(email, recent);
  else failures.delete(email);
  return recent.length >= TRIES;
}

async function logIn(email, password) {
  if (tooMany(email)) return failure(429, 'over_request_rate_limit');
  const user = get(`select ${COLUMNS}, password_hash from users where email = ?`, email);
  if (!(await matches(password, user?.password_hash ?? NOBODY)) || !user) {
    if (failures.size > 10_000) failures.clear();
    failures.set(email, [...(failures.get(email) ?? []), Date.now()]);
    return failure(400, 'invalid_credentials');
  }
  failures.delete(email);
  return { status: 200, body: startSession(user) };
}

async function signUp(email, password) {
  if (process.env.SIGNUP === 'off') return failure(422, 'signup_disabled');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failure(400, 'validation_failed');
  if (password.length < MIN_PASSWORD) return failure(422, 'weak_password');
  const user = await createUser({ email, password });
  return user ? { status: 200, body: startSession(user) } : failure(422, 'user_already_exists');
}

export async function auth(action, method, params, claims, body) {
  const email = String(body?.email ?? '')
    .trim()
    .toLowerCase();
  const password = String(body?.password ?? '');
  if (action === 'token' && params.get('grant_type') === 'password') return logIn(email, password);
  if (action === 'token') {
    const token = String(body?.refresh_token ?? '');
    const found = get('select user_id from sessions where token_hash = ?', digest(token));
    return found
      ? { status: 200, body: session(userById(found.user_id), token) }
      : failure(400, 'refresh_token_not_found');
  }
  if (action === 'signup') return signUp(email, password);
  if (action === 'user' && method === 'GET') {
    const user = userById(claims.sub);
    return user ? { status: 200, body: userBody(user) } : failure(403, 'user_not_found');
  }
  if (action === 'logout') {
    run('delete from sessions where token_hash = ?', claims.session_id ?? '');
    return { status: 204 };
  }
  if (action.startsWith('admin/users/') && method === 'DELETE' && claims.role === 'service_role') {
    transaction(SERVER, () =>
      run('delete from users where id = ?', action.slice('admin/users/'.length)),
    );
    return { status: 200, body: {} };
  }
  return failure(404, 'not_found');
}

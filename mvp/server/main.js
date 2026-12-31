// MVP 서버. 이 프로그램 하나가 화면, 로그인, 기록, 녹음, AI 정리를 모두 맡는다.
import { DATA, DIST, HOST, PORT, SAMPLE } from './env';

import { createReadStream, existsSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

import { allowed, auth, claimsOf, loadSecret } from './auth';
import { openDatabase, run, SERVER, transaction } from './db';
import { callFunction, loadFunctions, usesRealAi } from './functions';
import { watchPrescriptions } from './prescriptions';
import { startRealtime } from './realtime';
import { rest } from './rest';
import { PAST_AUDIO, seed } from './seed';
import { openStorage, saveFile, storage } from './storage';

const WEB = path.join(DIST, 'web');
const DATABASE = path.join(DATA, 'caremate.sqlite');
const RECORDINGS = path.join(DATA, 'recordings');
const MAX_BODY = 1024 * 1024;
const HOUR = 3_600_000;

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

const say = (line) => process.stdout.write(`${line}\n`);

class BodyError extends Error {
  status = 400;
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw new BodyError('too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function parse(buffer) {
  if (buffer.length === 0) return undefined;
  try {
    return JSON.parse(buffer.toString());
  } catch {
    throw new BodyError('invalid json');
  }
}

async function send(response, { status, headers = {}, body, stream }) {
  response.writeHead(status, {
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    ...headers,
  });
  // 듣다가 멈추면 연결이 끊긴다. 오류가 아니다.
  if (stream) await pipeline(stream, response).catch(() => undefined);
  else response.end(body === undefined ? undefined : JSON.stringify(body));
}

async function api(request, response, url) {
  const [, service, rest1] = /^\/(auth|rest|functions|storage)\/v1\/(.+)$/.exec(url.pathname) ?? [];
  if (!service) return send(response, { status: 404, body: { message: 'not found' } });
  const name = decodeURIComponent(rest1);
  const claims = claimsOf(request.headers);
  if (service === 'auth' && name !== 'user' && !name.startsWith('admin/')) {
    const body = parse(await readBody(request));
    return send(
      response,
      await auth(name, request.method, url.searchParams, claims ?? { role: 'anon' }, body),
    );
  }
  if (!claims)
    return send(response, { status: 401, body: { code: 'PGRST301', message: 'expired' } });

  if (service === 'storage') {
    if (!allowed(claims)) return send(response, { status: 403, body: { message: 'not allowed' } });
    const readJson = async () => parse(await readBody(request)) ?? {};
    const location = name.replace(/^object\//, '');
    return send(response, await storage(location, request, url, claims, readJson));
  }
  const raw = await readBody(request);
  const body = parse(raw);
  if (!allowed(claims, url.pathname, body)) {
    return send(response, { status: 403, body: { message: 'not allowed' } });
  }
  if (service === 'auth') {
    return send(response, await auth(name, request.method, url.searchParams, claims, body));
  }
  if (service === 'rest') {
    if (claims.role === 'anon') {
      return send(response, { status: 401, body: { code: '42501', message: 'not signed in' } });
    }
    const { method, headers } = request;
    return send(response, rest(claims, name, method, url.searchParams, headers, body));
  }
  const answer = await callFunction(
    name,
    claims,
    new Request(url, {
      method: request.method,
      headers: { authorization: request.headers.authorization ?? '' },
      body: raw.length > 0 ? raw : undefined,
    }),
  );
  response.writeHead(answer.status, Object.fromEntries(answer.headers));
  response.end(Buffer.from(await answer.arrayBuffer()));
}

/** 화면 파일. 없는 주소는 앱이 스스로 화면을 찾는다. */
async function page(request, response, url, index) {
  const file = path.join(WEB, path.normalize(decodeURIComponent(url.pathname)));
  const type = TYPES[path.extname(file)];
  if (type && file.startsWith(WEB + path.sep) && existsSync(file) && !file.endsWith('.html')) {
    // 이름에 내용 번호가 들어 있는 파일은 오래 기억해도 된다.
    const fixed = url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/');
    const headers = {
      'content-type': type,
      'cache-control': fixed ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    return send(response, { status: 200, headers, stream: createReadStream(file) });
  }
  if (type && type !== TYPES['.html']) return send(response, { status: 404 });
  response.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
  response.end(index);
}

function start() {
  const settings = JSON.stringify({ sample: SAMPLE, realAi: usesRealAi() });
  const key = process.env.KAKAO_MAP_KEY;
  if (key && !/^\w+$/.test(key)) throw new Error('카카오맵 키의 모양이 맞지 않아요.');
  let index = readFileSync(path.join(WEB, 'index.html'), 'utf8').replace(
    '<!-- 설정 -->',
    () => `<script>window.__careMate = ${settings};</script>`,
  );
  if (key) index = index.replace(/(<meta name="kakao-map-key" content=")[^"]*/, `$1${key}`);

  const server = createServer(async (request, response) => {
    response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    try {
      const url = new URL(request.url, `http://${HOST}:${PORT}`);
      if (/^\/(auth|rest|functions|storage)\//.test(url.pathname)) {
        await api(request, response, url);
      } else await page(request, response, url, index);
    } catch (error) {
      // 진료 내용이 섞일 수 있으므로 오류의 종류만 남긴다 (계약 6절 7항).
      if (!(error instanceof BodyError)) process.stderr.write(`[server] ${error?.name}\n`);
      if (response.headersSent) return response.destroy();
      const status = error instanceof URIError ? 400 : (error?.status ?? 500);
      await send(response, { status, body: { message: 'failed' } });
    }
  });
  startRealtime(server);
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, HOST, resolve);
  });
}

const addresses = () =>
  Object.values(networkInterfaces())
    .flat()
    .filter((net) => net?.family === 'IPv4' && !net.internal)
    .map((net) => `http://${net.address}:${PORT}`);

if (process.argv.includes('--reset')) {
  for (const end of ['', '-wal', '-shm']) rmSync(`${DATABASE}${end}`, { force: true });
  rmSync(RECORDINGS, { recursive: true, force: true });
  say('저장한 기록과 녹음을 모두 지웠어요. 다시 켜면 처음 상태로 시작해요.');
} else {
  const fresh = openDatabase(DATABASE);
  openStorage(RECORDINGS);
  loadSecret();
  if (fresh && SAMPLE) {
    await seed();
    await saveFile(PAST_AUDIO, createReadStream(path.join(WEB, 'files/past-visit.mp3')));
  }
  // 정리하던 중에 서버가 꺼졌던 진료는 다시 시도할 수 있게 한다.
  transaction(SERVER, () => run("update visits set status = 'failed' where status = 'processing'"));
  const purge = await loadFunctions(`http://127.0.0.1:${PORT}`);
  watchPrescriptions();
  await start();
  void purge();
  setInterval(() => void purge(), 6 * HOUR).unref();

  say(`\nCareMate MVP가 켜졌어요. 끄려면 Ctrl+C를 누르세요.\n`);
  say(`  이 컴퓨터      http://localhost:${PORT}`);
  for (const address of addresses()) say(`  같은 와이파이  ${address}`);
  say(`  기록 파일      ${DATABASE}`);
  say(
    `  AI 정리        ${usesRealAi() ? '실제 Claude' : '예시 답 (mvp/.env에 LLM_API_KEY를 넣으면 실제 Claude)'}`,
  );
  if (SAMPLE) say('  연습용 계정    soonja@demo.caremate.test / test1234');
}

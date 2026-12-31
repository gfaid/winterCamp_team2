// 녹음 파일. Supabase Storage의 recordings 자리이고, data/recordings/<환자>/<진료>.<확장자>에 둔다.
import { createReadStream } from 'node:fs';
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

import { canView } from './access';
import { createToken, readToken } from './auth';
import { get, transaction } from './db';

const MAX_BYTES = 300 * 1024 * 1024;
const FILE = /^([0-9a-f]{8}-[0-9a-f-]{27})\/([\w-]+\.\w+)$/;
const FOLDER = /^[0-9a-f]{8}-[0-9a-f-]{27}$/;

let folder;
export const openStorage = (location) => {
  folder = location;
};

const notFound = {
  status: 404,
  body: { statusCode: '404', error: 'not_found', message: 'Object not found' },
};
const denied = {
  status: 403,
  body: { statusCode: '403', error: 'Unauthorized', message: 'not allowed' },
};

const isServer = (claims) => claims.role === 'service_role';
const canWrite = (claims, patient) => isServer(claims) || claims.sub === patient;
/** 본인과 보호자만 듣는다. */
const canRead = (claims, patient) =>
  isServer(claims) ||
  transaction(
    claims,
    () => get(`select ${canView('t.id', 'audio')} as ok from (select ? as id) t`, patient).ok === 1,
  );

const sizeOf = async (name) =>
  (await stat(path.join(folder, name)).catch(() => null))?.size ?? null;

/** 파일 앞부분을 보고 소리 형식을 정한다. */
async function typeOf(name) {
  const file = await open(path.join(folder, name));
  try {
    const { buffer } = await file.read(Buffer.alloc(4), 0, 4, 0);
    return buffer.toString('latin1') === 'RIFF' ? 'audio/wav' : 'audio/mpeg';
  } finally {
    await file.close();
  }
}

export async function saveFile(name, source) {
  const target = path.join(folder, name);
  const part = `${target}.${process.hrtime.bigint()}.part`;
  await mkdir(path.dirname(target), { recursive: true });
  const file = await open(part, 'w');
  let bytes = 0;
  try {
    await pipeline(
      source,
      async function* limit(chunks) {
        for await (const chunk of chunks) {
          bytes += chunk.length;
          if (bytes > MAX_BYTES) throw new Error('too large');
          yield chunk;
        }
      },
      file.createWriteStream(),
    );
    await rename(part, target);
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
}

/** 재생기가 중간부터 들을 수 있게 원하는 부분만 보낸다. */
async function play(name, request) {
  const size = await sizeOf(name);
  if (size === null) return notFound;
  const headers = {
    'content-type': await typeOf(name),
    'accept-ranges': 'bytes',
    'cache-control': 'private, no-store',
  };
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '') ?? [];
  if (!from && !to) {
    return {
      status: 200,
      headers: { ...headers, 'content-length': size },
      stream: createReadStream(path.join(folder, name)),
    };
  }
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (start > end) return { status: 416, headers: { 'content-range': `bytes */${size}` } };
  return {
    status: 206,
    headers: {
      ...headers,
      'content-length': end - start + 1,
      'content-range': `bytes ${start}-${end}/${size}`,
    },
    stream: createReadStream(path.join(folder, name), { start, end }),
  };
}

async function list(claims, { prefix, limit = 100, offset = 0 }) {
  if (!FOLDER.test(prefix) || !canRead(claims, prefix)) return { status: 200, body: [] };
  const names = await readdir(path.join(folder, prefix)).catch(() => []);
  const files = names.filter((name) => FILE.test(`${prefix}/${name}`)).sort();
  return {
    status: 200,
    body: files.slice(offset, offset + limit).map((name) => ({ name, id: `${prefix}/${name}` })),
  };
}

async function remove(claims, prefixes) {
  for (const name of Array.isArray(prefixes) ? prefixes : []) {
    const [, patient] = FILE.exec(name) ?? [];
    if (!patient) return notFound;
    if (!canWrite(claims, patient)) return denied;
    await rm(path.join(folder, name), { force: true });
  }
  return { status: 200, body: [] };
}

/** location: /storage/v1/object/ 다음의 글자 */
export async function storage(location, request, url, claims, readJson) {
  const [, action, name] = /^(?:(sign|list|info)\/)?recordings(?:\/(.*))?$/.exec(location) ?? [];
  const { method } = request;
  // 서명된 주소는 로그인 없이 열린다. 짧은 시간만 쓸 수 있다.
  if (action === 'sign' && method === 'GET') {
    const ticket = readToken(url.searchParams.get('token'));
    return ticket?.file === name && FILE.test(name) ? play(name, request) : notFound;
  }
  if (claims.role === 'anon') return denied;
  if (action === 'list' && method === 'POST') return list(claims, await readJson());
  if (!action && !name && method === 'DELETE') return remove(claims, (await readJson()).prefixes);

  const [, patient] = FILE.exec(name ?? '') ?? [];
  if (!patient) return notFound;
  if (!action && (method === 'POST' || method === 'PUT')) {
    if (!canWrite(claims, patient)) return denied;
    await saveFile(name, request);
    return { status: 200, body: { Key: `recordings/${name}`, Id: name } };
  }
  if (!canRead(claims, patient) || (await sizeOf(name)) === null) return notFound;
  if (action === 'sign') {
    const { expiresIn } = await readJson();
    const seconds = Math.min(Math.max(Number(expiresIn) || 60, 1), 3600);
    const token = createToken({ file: name }, seconds);
    return { status: 200, body: { signedURL: `/object/sign/recordings/${name}?token=${token}` } };
  }
  return { status: 200, body: { name, id: name } };
}

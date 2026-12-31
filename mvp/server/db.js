// SQLite 파일 하나를 연다. 모든 읽기와 쓰기가 이 파일을 지난다.
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import schema from './schema.sql';

/** 표를 바꾸면 올린다. 다른 번호로 만든 파일은 열지 않는다. */
const VERSION = 1;

export const SERVER = { role: 'service_role' };

export let db;
/** 지금 요청한 사람. node:sqlite는 한 번에 하나씩 처리하므로 요청끼리 섞이지 않는다. */
let caller = SERVER;
let working = false;
let changes = [];
const listeners = new Set();

/** 파일을 연다. 새로 만들었으면 true */
export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec('pragma journal_mode = wal; pragma foreign_keys = on; pragma busy_timeout = 5000;');
  db.function('uuid', () => randomUUID());
  db.function('now', () => new Date().toISOString());
  db.function('uid', () => caller.sub ?? null);
  db.function('acting', () => caller.act?.sub ?? null);
  db.function('my_subscription', () => mySubscription());
  db.function('changed', (table, type, id) => {
    changes.push({ table, type, id });
    return null;
  });

  const { user_version: version } = db.prepare('pragma user_version').get();
  if (version === VERSION) return false;
  if (version !== 0)
    throw new Error('다른 버전에서 만든 데이터예요. npm run mvp:reset 으로 새로 만들어 주세요.');
  transaction(SERVER, () => db.exec(`${schema}\npragma user_version = ${VERSION};`));
  return true;
}

export const all = (sql, ...params) => db.prepare(sql).all(...params);
export const get = (sql, ...params) => db.prepare(sql).get(...params);
export const run = (sql, ...params) => db.prepare(sql).run(...params);

export const mySubscription = () =>
  get(
    'select subscription_id as id from subscription_members where user_id = ?',
    caller.sub ?? null,
  )?.id ?? null;

/** 부른 사람(claims)으로 work를 한 번에 처리한다. 실패하면 모두 되돌린다. */
export function transaction(claims, work) {
  if (working) throw new Error('nested transaction');
  working = true;
  caller = claims;
  db.exec('begin immediate');
  try {
    const result = work();
    db.exec('commit');
    const done = changes;
    const told = [...listeners];
    if (done.length > 0) setImmediate(() => told.forEach((listener) => listener(done)));
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec('rollback');
    throw error;
  } finally {
    changes = [];
    caller = SERVER;
    working = false;
  }
}

/** 저장이 끝난 뒤 바뀐 것을 알린다. */
export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

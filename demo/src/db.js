// 브라우저 안의 Postgres. 저장소의 마이그레이션과 데모 데이터를 그대로 실행한다.
import { PGlite } from '@electric-sql/pglite';
import migrations from 'demo:migrations';

import seed from '../../supabase/seed.sql';
import { prepare } from './extension';
import schema from './schema.sql';

let db;

export async function openDatabase({ pgliteWasm, initdbWasm, data }) {
  const [pgliteWasmModule, initdbWasmModule] = await Promise.all([
    WebAssembly.compile(pgliteWasm),
    WebAssembly.compile(initdbWasm),
  ]);
  db = await PGlite.create({ pgliteWasmModule, initdbWasmModule, fsBundle: new Blob([data]) });
  await db.exec(schema);
  for (const sql of migrations) {
    // 예약 작업용 확장은 브라우저에 없다. 데모에서는 쓰이지 않는다.
    await db.exec(sql.replace(/^create extension .*$/gm, ''));
  }
  await db.exec(seed);
  await prepare({
    exec: (sql) => db.exec(sql),
    query: asAdmin,
    asCaller,
    listen: (channel, listener) => db.listen(channel, listener),
  });
  await watchChanges();
}

/** 서버 권한으로 실행한다. */
export const asAdmin = async (sql, params) => (await db.query(sql, params)).rows;

/** 로그인한 사람의 권한(RLS)으로 실행한다. */
export const asCaller = (claims, sql, params) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await tx.exec(
      `set local role ${claims.role === 'service_role' ? 'service_role' : claims.role === 'authenticated' ? 'authenticated' : 'anon'}`,
    );
    return (await tx.query(sql, params)).rows;
  });

const listeners = new Set();
export const onChange = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Realtime에 등록된 표가 바뀌면 알린다. */
async function watchChanges() {
  await db.exec(`
    create function public.demo_changed() returns trigger language plpgsql security definer as $$
    begin
      perform pg_notify('demo_changes', json_build_object(
        'table', tg_table_name, 'type', tg_op, 'id', coalesce(new.id, old.id))::text);
      return null;
    end $$;`);
  const tables = await asAdmin(
    "select tablename from pg_publication_tables where pubname = 'supabase_realtime'",
  );
  for (const { tablename } of tables) {
    await db.exec(`create trigger demo_changed after insert or update or delete on public.${tablename}
      for each row execute function public.demo_changed()`);
  }
  await db.listen('demo_changes', (payload) => {
    const change = JSON.parse(payload);
    // 실제 Realtime처럼 요청의 응답보다 조금 늦게 알린다.
    setTimeout(() => listeners.forEach((listener) => listener(change)), 300);
  });
}

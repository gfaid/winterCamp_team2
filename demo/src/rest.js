// supabase-js가 보내는 표 조회와 함수 호출(PostgREST 형식)을 SQL로 바꾼다. 이 앱이 쓰는 문법만 다룬다.
import { asAdmin, asCaller } from './db';

const id = (name) => `"${name.replaceAll('"', '""')}"`;
const text = (value) => `'${String(value).replaceAll("'", "''")}'`;

let catalog;
async function loadCatalog() {
  const [columns, links, uniques, functions] = await Promise.all([
    asAdmin(`select c.relname as table, a.attname as name, format_type(a.atttypid, a.atttypmod) as type
      from pg_attribute a join pg_class c on c.oid = a.attrelid
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped`),
    asAdmin(`select o.conname as name, c.relname as table, r.relname as target,
        (select array_agg(attname::text order by k.i) from unnest(o.conkey) with ordinality k(n, i) join pg_attribute on attrelid = o.conrelid and attnum = k.n) as cols,
        (select array_agg(attname::text order by k.i) from unnest(o.confkey) with ordinality k(n, i) join pg_attribute on attrelid = o.confrelid and attnum = k.n) as target_cols
      from pg_constraint o join pg_class c on c.oid = o.conrelid join pg_class r on r.oid = o.confrelid
      where o.contype = 'f' and o.connamespace = 'public'::regnamespace`),
    asAdmin(`select c.relname as table, i.indisprimary as pk,
        (select array_agg(attname::text) from pg_attribute where attrelid = c.oid and attnum = any(i.indkey)) as cols
      from pg_index i join pg_class c on c.oid = i.indrelid
      where i.indisunique and i.indpred is null and c.relnamespace = 'public'::regnamespace`),
    asAdmin(`select p.proname as name, p.proretset as many, t.typname as returns, t.typtype as kind,
        coalesce((select json_agg(json_build_object('name', p.proargnames[i], 'type', format_type(p.proargtypes[i - 1], null)) order by i)
          from generate_series(1, p.pronargs) i), '[]') as args
      from pg_proc p join pg_type t on t.oid = p.prorettype where p.pronamespace = 'public'::regnamespace`),
  ]);
  const tables = {};
  for (const { table, name, type } of columns) (tables[table] ??= {})[name] = type;
  return {
    tables,
    links,
    uniques,
    functions: Object.fromEntries(functions.map((f) => [f.name, f])),
  };
}

class RestError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

/** 괄호 밖의 쉼표로 나눈다. */
function splitTop(source) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of source) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  return current ? [...parts, current] : parts;
}

function parseSelect(source) {
  return splitTop(source.replace(/\s/g, '')).map((part) => {
    const [, alias, name, hints, inner] =
      /^(?:(\w+):)?([\w*]+)((?:!\w+)*)(?:\((.*)\))?$/.exec(part) ?? [];
    if (!name) throw new RestError(400, 'PGRST100', 'unsupported select');
    if (inner === undefined) return { column: name, as: alias ?? name };
    const marks = hints.split('!').filter(Boolean);
    return {
      embed: name,
      as: alias ?? name,
      inner: marks.includes('inner'),
      hint: marks.find((mark) => mark !== 'inner' && mark !== 'left'),
      nodes: parseSelect(inner),
    };
  });
}

const OPERATORS = {
  eq: '=',
  neq: '<>',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
  like: 'like',
  ilike: 'ilike',
};

function condition(table, alias, key, raw) {
  const [column, path] = key.split('->>');
  const type = catalog.tables[table]?.[column];
  if (!type) throw new RestError(400, '42703', 'unknown column');
  const target = path ? `${alias}.${id(column)}->>${text(path)}` : `${alias}.${id(column)}`;
  const cast = path ? 'text' : type;
  const negate = raw.startsWith('not.');
  const rest = negate ? raw.slice(4) : raw;
  const dot = rest.indexOf('.');
  const operator = rest.slice(0, dot);
  const value = rest.slice(dot + 1);
  let sql;
  if (operator === 'is' && /^(null|true|false)$/.test(value)) sql = `${target} is ${value}`;
  else if (operator === 'in') {
    const items = [...value.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)];
    const list = items.map((m) => `${text(m[1]?.replace(/\\(.)/g, '$1') ?? m[2])}::${cast}`);
    sql = list.length ? `${target} in (${list.join(',')})` : 'false';
  } else if (operator === 'like' || operator === 'ilike') {
    sql = `${target} ${operator} ${text(value.replaceAll('*', '%'))}`;
  } else if (OPERATORS[operator]) sql = `${target} ${OPERATORS[operator]} ${text(value)}::${cast}`;
  else throw new RestError(400, 'PGRST100', 'unsupported filter');
  return negate ? `not (${sql})` : sql;
}

const CONTROL = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);

/** 검색 조건을 표(path)마다 모은다. 바깥 표의 path는 ''. */
function parseQuery(params) {
  const scopes = {};
  for (const [key, value] of params) {
    const dot = key.lastIndexOf('.');
    const path = dot < 0 ? '' : key.slice(0, dot);
    const name = dot < 0 ? key : key.slice(dot + 1);
    const scope = (scopes[path] ??= { filters: [] });
    if (CONTROL.has(name)) scope[name] = value;
    else scope.filters.push([name, value]);
  }
  return scopes;
}

function relation(table, node) {
  const found = catalog.links.filter(
    (link) =>
      (!node.hint || link.name === node.hint) &&
      ((link.table === table && link.target === node.embed) ||
        (link.target === table && link.table === node.embed)),
  );
  if (found.length !== 1) throw new RestError(300, 'PGRST201', 'ambiguous relation');
  const [link] = found;
  if (link.table === table) return { one: true, here: link.cols, there: link.target_cols };
  const one = catalog.uniques.some(
    (unique) => unique.table === link.table && unique.cols.every((c) => link.cols.includes(c)),
  );
  return { one, here: link.target_cols, there: link.cols };
}

let counter = 0;
function selectSql(table, nodes, scopes, path = '', { from, join } = {}) {
  const alias = `t${counter++}`;
  const scope = scopes[path] ?? { filters: [] };
  const where = scope.filters.map(([key, value]) => condition(table, alias, key, value));
  if (join) where.push(join(alias));
  const columns = nodes.map((node) => {
    if (node.column)
      return node.column === '*' ? `${alias}.*` : `${alias}.${id(node.column)} as ${id(node.as)}`;
    const { one, here, there } = relation(table, node);
    const inner = selectSql(node.embed, node.nodes, scopes, path ? `${path}.${node.as}` : node.as, {
      join: (child) =>
        here.map((c, i) => `${alias}.${id(c)} = ${child}.${id(there[i])}`).join(' and '),
    });
    if (node.inner) where.push(`exists (${inner})`);
    const rows = one
      ? `select row_to_json(x) from (${inner}) x limit 1`
      : `select coalesce(json_agg(row_to_json(x)), '[]') from (${inner}) x`;
    return `(${rows}) as ${id(node.as)}`;
  });
  const order = scope.order
    ?.split(',')
    .map((item) => {
      const [column, ...how] = item.split('.');
      const nulls = how.includes('nullsfirst')
        ? ' nulls first'
        : how.includes('nullslast')
          ? ' nulls last'
          : '';
      return `${alias}.${id(column)} ${how.includes('desc') ? 'desc' : 'asc'}${nulls}`;
    })
    .join(', ');
  return [
    `select ${columns.join(', ')} from ${from ?? `public.${id(table)}`} ${alias}`,
    where.length ? `where ${where.join(' and ')}` : '',
    order ? `order by ${order}` : '',
    scope.limit ? `limit ${Number(scope.limit)}` : '',
    scope.offset ? `offset ${Number(scope.offset)}` : '',
  ].join(' ');
}

const rowsOf = (sql) => `select coalesce(json_agg(row_to_json(r)), '[]') as body from (${sql}) r`;

function writeSql(method, table, scopes, body) {
  const columns = scopes['']?.columns
    ? splitTop(scopes[''].columns).map((c) => c.replaceAll('"', ''))
    : [...new Set([body].flat().flatMap((row) => Object.keys(row ?? {})))];
  const list = columns.map(id).join(', ');
  const target = `public.${id(table)}`;
  const where = (scopes['']?.filters ?? []).map(([key, value]) =>
    condition(table, 'w', key, value),
  );
  const filter = where.length ? `where ${where.join(' and ')}` : '';
  if (method === 'DELETE') return { sql: `delete from ${target} w ${filter}`, params: [] };
  if (method === 'PATCH') {
    const set = columns.map((c) => `${id(c)} = b.${id(c)}`).join(', ');
    return {
      sql: `update ${target} w set ${set} from json_populate_record(null::${target}, $1::json) b ${filter}`,
      params: [JSON.stringify(body)],
      returning: 'w.*',
    };
  }
  return {
    sql: `insert into ${target} (${list}) select ${list} from json_populate_recordset(null::${target}, $1::json)`,
    params: [JSON.stringify([body].flat())],
    columns,
  };
}

function conflictSql(table, scopes, prefer, columns) {
  const how = /resolution=(\S+?)-duplicates/.exec(prefer)?.[1];
  if (!how) return '';
  const keys =
    scopes['']?.on_conflict?.split(',') ??
    catalog.uniques.find((u) => u.table === table && u.pk).cols;
  const target = `on conflict (${keys.map(id).join(', ')}) do`;
  if (how === 'ignore') return `${target} nothing`;
  return `${target} update set ${columns.map((c) => `${id(c)} = excluded.${id(c)}`).join(', ')}`;
}

async function callProcedure(claims, name, args) {
  const fn = catalog.functions[name];
  if (!fn) throw new RestError(404, 'PGRST202', 'unknown function');
  const given = fn.args.filter((arg) => arg.name in args);
  const from = given.length
    ? `json_to_record($1::json) as a(${given.map((arg) => `${id(arg.name)} ${arg.type}`).join(', ')}), `
    : '';
  const call = `public.${id(name)}(${given.map((arg) => `${id(arg.name)} := a.${id(arg.name)}`).join(', ')})`;
  const params = given.length ? [JSON.stringify(args)] : [];
  const rows = await asCaller(
    claims,
    `select to_json(f) as body from ${from}lateral ${call} f`,
    params,
  );
  if (fn.returns === 'void') return { status: 204 };
  return { status: 200, body: fn.many ? rows.map((row) => row.body) : (rows[0]?.body ?? null) };
}

const STATUS = { 42501: 403, 23505: 409, 23503: 409 };

export async function rest(claims, method, url, headers, body) {
  catalog ??= await loadCatalog();
  const [, name] = /\/rest\/v1\/(.+)$/.exec(url.pathname);
  try {
    if (name.startsWith('rpc/')) return await callProcedure(claims, name.slice(4), body ?? {});
    if (!catalog.tables[name]) throw new RestError(404, 'PGRST205', 'unknown table');
    const prefer = headers.get('prefer') ?? '';
    const scopes = parseQuery(url.searchParams);
    const nodes = parseSelect(scopes['']?.select ?? '*');
    let rows;
    if (method === 'GET' || method === 'HEAD') {
      const sql = selectSql(name, nodes, scopes);
      if (method === 'HEAD') {
        const [{ total }] = await asCaller(claims, `select count(*)::int as total from (${sql}) c`);
        return { status: 200, headers: { 'content-range': `*/${total}` } };
      }
      [{ body: rows }] = await asCaller(claims, rowsOf(sql));
    } else {
      const write = writeSql(method, name, scopes, body);
      if (method === 'POST') write.sql += ` ${conflictSql(name, scopes, prefer, write.columns)}`;
      if (!prefer.includes('return=representation')) {
        await asCaller(claims, write.sql, write.params);
        return { status: method === 'POST' ? 201 : 204 };
      }
      const sql = selectSql(name, nodes, {}, '', { from: 'written' });
      [{ body: rows }] = await asCaller(
        claims,
        `with written as (${write.sql} returning ${write.returning ?? '*'}) ${rowsOf(sql)}`,
        write.params,
      );
    }
    if (headers.get('accept')?.includes('vnd.pgrst.object')) {
      if (rows.length !== 1) throw new RestError(406, 'PGRST116', 'not a single row');
      return { status: 200, body: rows[0] };
    }
    return { status: method === 'POST' ? 201 : 200, body: rows };
  } catch (error) {
    return {
      status: error.status ?? STATUS[error.code] ?? 400,
      body: { code: error.code ?? 'demo', message: error.message, details: null, hint: null },
    };
  }
}

// supabase-js가 보내는 표 조회와 저장(PostgREST 형식)을 SQLite로 처리한다. 이 앱이 쓰는 문법만 다룬다.
import { EDITABLE, HIDDEN, POLICIES, signAsGuardian } from './access';
import { all, get, transaction } from './db';
import { callProcedure } from './rpc';
import { fromDb, RestError, toDb } from './types';

const id = (name) => `"${name}"`;
const marks = (list) => list.map(() => '?').join(', ');

const denied = () => new RestError(403, '42501', 'not allowed');

let catalog;
/** 표의 열과 관계를 SQLite에서 읽는다. */
function loadCatalog() {
  const tables = {};
  const links = [];
  const uniques = [];
  for (const { name } of all("select name from sqlite_schema where type = 'table'")) {
    if (HIDDEN.has(name) || name.startsWith('sqlite_')) continue;
    const columns = all('select name, type, pk from pragma_table_info(?)', name);
    tables[name] = Object.fromEntries(columns.map((column) => [column.name, column.type]));
    const primary = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
    uniques.push({ table: name, primary: true, columns: primary.map((column) => column.name) });
    for (const index of all('select name from pragma_index_list(?) where "unique" = 1', name)) {
      const parts = all('select name from pragma_index_info(?)', index.name);
      uniques.push({ table: name, columns: parts.map((part) => part.name) });
    }
    for (const link of all('select * from pragma_foreign_key_list(?)', name)) {
      links.push({
        name: `${name}_${link.from}_fkey`,
        table: name,
        column: link.from,
        target: link.table,
        targetColumn: link.to,
      });
    }
  }
  return { tables, links, uniques };
}

// ───────────── 요청 읽기 ─────────────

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
    const options = hints.split('!').filter(Boolean);
    return {
      embed: name,
      as: alias ?? name,
      inner: options.includes('inner'),
      hint: options.find((option) => option !== 'inner' && option !== 'left'),
      nodes: parseSelect(inner),
    };
  });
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

function typeOf(table, column) {
  const type = catalog.tables[table]?.[column];
  if (!type) throw new RestError(400, '42703', 'unknown column');
  return type;
}

const OPERATORS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };

/** 조건 하나를 { sql, params }로 바꾼다. 값은 늘 params로만 넘긴다. */
function condition(table, alias, key, raw) {
  const [column, path] = key.split('->>');
  const type = typeOf(table, column);
  const before = path === undefined ? [] : [path];
  const target = `${alias}.${id(column)}${path === undefined ? '' : ' ->> ?'}`;
  const convert = (value) => toDb(value, path === undefined ? type : 'TEXT');
  const negate = raw.startsWith('not.');
  const rest = negate ? raw.slice(4) : raw;
  const dot = rest.indexOf('.');
  const operator = rest.slice(0, dot);
  const value = rest.slice(dot + 1);
  const done = (sql, ...params) => ({
    sql: negate ? `not (${sql})` : sql,
    params: [...before, ...params],
  });
  if (operator === 'is' && /^(null|true|false)$/.test(value)) {
    return done(`${target} is ${{ null: 'null', true: 1, false: 0 }[value]}`);
  }
  if (operator === 'in') {
    const items = [...value.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) =>
      convert(m[1]?.replace(/\\(.)/g, '$1') ?? m[2]),
    );
    return done(`${target} in (${marks(items)})`, ...items);
  }
  if (operator === 'like' || operator === 'ilike') {
    return done(`${target} like ? escape '\\'`, value.replaceAll('*', '%'));
  }
  if (!Object.hasOwn(OPERATORS, operator)) {
    throw new RestError(400, 'PGRST100', 'unsupported filter');
  }
  return done(`${target} ${OPERATORS[operator]} ?`, convert(value));
}

// ───────────── 읽기 ─────────────

function relation(table, node) {
  const found = catalog.links.filter(
    (link) =>
      (!node.hint || link.name === node.hint) &&
      ((link.table === table && link.target === node.embed) ||
        (link.target === table && link.table === node.embed)),
  );
  if (found.length !== 1) throw new RestError(300, 'PGRST201', 'ambiguous relation');
  const [link] = found;
  if (link.table === table) return { one: true, here: link.column, there: link.targetColumn };
  const one = catalog.uniques.some(
    (unique) =>
      unique.table === link.table && unique.columns.every((column) => column === link.column),
  );
  return { one, here: link.targetColumn, there: link.column };
}

const ruleFor = (claims, table, action) => {
  if (claims.role === 'service_role') return null;
  return POLICIES[table]?.[action] ?? 'false';
};

/** 접근 규칙의 t를 이번 질의에서 쓰는 이름으로 바꾼다. */
const as = (rule, alias) => rule.replaceAll(/\bt\./g, `${alias}.`);

/** 접근 규칙, 검색 조건, 안쪽 표의 조건(!inner)을 모두 만족하는 줄 */
function whereOf(claims, table, alias, nodes, scopes, path) {
  const parts = (scopes[path]?.filters ?? []).map(([key, value]) =>
    condition(table, alias, key, value),
  );
  const rule = ruleFor(claims, table, 'select');
  if (rule) parts.push({ sql: `(${as(rule, alias)})`, params: [] });
  for (const node of nodes) {
    if (!node.inner) continue;
    const { here, there } = relation(table, node);
    const child = `${alias}_${node.as}`;
    const childPath = path ? `${path}.${node.as}` : node.as;
    const inner = whereOf(claims, node.embed, child, node.nodes, scopes, childPath);
    parts.push({
      sql: `exists (select 1 from ${id(node.embed)} ${child}
        where ${child}.${id(there)} = ${alias}.${id(here)} and ${inner.sql})`,
      params: inner.params,
    });
  }
  return {
    sql: parts.map((part) => part.sql).join(' and ') || 'true',
    params: parts.flatMap((part) => part.params),
  };
}

function orderOf(table, order) {
  const items = (order?.split(',') ?? []).map((item) => {
    const [column, ...how] = item.split('.');
    typeOf(table, column);
    const down = how.includes('desc');
    // Postgres처럼 빈 값은 오름차순이면 뒤에, 내림차순이면 앞에 둔다.
    const first = how.includes('nullsfirst') || (down && !how.includes('nullslast'));
    return `t.${id(column)} ${down ? 'desc' : 'asc'} nulls ${first ? 'first' : 'last'}`;
  });
  return [...items, 't.rowid'].join(', ');
}

const countOf = (value) => (/^\d+$/.test(value ?? '') ? Number(value) : null);

/** extra: { sql, params } — 이 줄들 가운데서만 찾는다. */
function read(claims, table, nodes, scopes, path = '', extra = { sql: 'true', params: [] }) {
  const scope = scopes[path] ?? {};
  const where = whereOf(claims, table, 't', nodes, scopes, path);
  const rows = all(
    `select t.* from ${id(table)} t where ${extra.sql} and ${where.sql}
     order by ${orderOf(table, scope.order)} limit ? offset ?`,
    ...extra.params,
    ...where.params,
    countOf(scope.limit) ?? -1,
    countOf(scope.offset) ?? 0,
  );
  const columns = catalog.tables[table];
  return rows.map((row) => {
    const result = {};
    for (const node of nodes) {
      if (node.column === '*') {
        for (const [name, type] of Object.entries(columns)) result[name] = fromDb(row[name], type);
      } else if (node.column) {
        result[node.as] = fromDb(row[node.column], typeOf(table, node.column));
      } else {
        const { one, here, there } = relation(table, node);
        const found = read(
          claims,
          node.embed,
          node.nodes,
          scopes,
          path ? `${path}.${node.as}` : node.as,
          { sql: `t.${id(there)} = ?`, params: [row[here]] },
        );
        result[node.as] = one ? (found[0] ?? null) : found;
      }
    }
    return result;
  });
}

// ───────────── 쓰기 ─────────────

const inRows = (rowids) => ({ sql: `t.rowid in (${marks(rowids)})`, params: rowids });

/** 저장한 뒤의 줄이 규칙에 맞지 않으면 모두 되돌린다. */
function check(claims, table, action, rowids) {
  const rule = ruleFor(claims, table, action);
  if (!rule) return;
  for (const rowid of rowids) {
    if (!get(`select 1 from ${id(table)} t where t.rowid = ? and (${rule})`, rowid)) throw denied();
  }
}

function insert(claims, table, rows, scope, prefer) {
  const resolution = /resolution=(\S+?)-duplicates/.exec(prefer)?.[1];
  const keys =
    scope.on_conflict?.split(',') ??
    catalog.uniques.find((unique) => unique.table === table && unique.primary).columns;
  keys.forEach((key) => typeOf(table, key));
  return rows.flatMap((source) => {
    const row = signAsGuardian(table, source, claims);
    const columns = Object.keys(row);
    const values = columns.map((column) => toDb(row[column], typeOf(table, column)));
    let conflict = '';
    if (resolution === 'ignore') conflict = `on conflict (${keys.map(id).join(', ')}) do nothing`;
    if (resolution === 'merge') {
      const same = keys.map((key) => `t.${id(key)} = ?`).join(' and ');
      const old = get(
        `select t.rowid as id from ${id(table)} t where ${same}`,
        ...keys.map((key) => values[columns.indexOf(key)] ?? null),
      );
      if (old) check(claims, table, 'update', [old.id]);
      const changes = columns.map((column) => `${id(column)} = excluded.${id(column)}`);
      conflict = `on conflict (${keys.map(id).join(', ')}) do update set ${changes.join(', ')}`;
    }
    const content = columns.length
      ? `(${columns.map(id).join(', ')}) values (${marks(values)})`
      : 'default values';
    const saved = all(
      `insert into ${id(table)} ${content} ${conflict} returning rowid as id`,
      ...values,
    ).map((written) => written.id);
    check(claims, table, 'insert', saved);
    return saved;
  });
}

/** 볼 수 있고, 그 일도 할 수 있는 줄만 고른다. */
function targets(claims, table, action, scopes) {
  const where = whereOf(claims, table, 't', [], scopes, '');
  const rule = ruleFor(claims, table, action) ?? 'true';
  return all(
    `select t.rowid as id from ${id(table)} t where ${where.sql} and (${rule})`,
    ...where.params,
  ).map((row) => row.id);
}

function update(claims, table, values, scopes) {
  const columns = Object.keys(values ?? {});
  const editable = EDITABLE[table];
  if (editable && claims.role !== 'service_role' && columns.some((c) => !editable.includes(c))) {
    throw denied();
  }
  const converted = columns.map((column) => toDb(values[column], typeOf(table, column)));
  const rowids = targets(claims, table, 'update', scopes);
  if (columns.length === 0) return rowids;
  for (const rowid of rowids) {
    all(
      `update ${id(table)} set ${columns.map((c) => `${id(c)} = ?`).join(', ')} where rowid = ?`,
      ...converted,
      rowid,
    );
  }
  check(claims, table, 'update', rowids);
  return rowids;
}

function write(claims, method, table, nodes, scopes, prefer, body) {
  const wanted = prefer.includes('return=representation');
  const show = (rowids) => {
    if (!wanted) return undefined;
    const rows = read(claims, table, nodes, {}, '', inRows(rowids));
    if (rows.length !== rowids.length) throw denied();
    return rows;
  };
  if (method === 'POST') {
    return show(insert(claims, table, [body].flat(), scopes[''] ?? {}, prefer));
  }
  if (method === 'PATCH') return show(update(claims, table, body, scopes));
  const rowids = targets(claims, table, 'delete', scopes);
  const rows = show(rowids);
  all(`delete from ${id(table)} where rowid in (${marks(rowids)})`, ...rowids);
  return rows;
}

// ───────────── 응답 ─────────────

const PRIMARY_KEY = 1555;
const UNIQUE = 2067;
const FOREIGN_KEY = 787;
const CHECK = 275;
const NOT_NULL = 1299;

/** 오류를 Supabase와 같은 번호로 바꾼다. */
function failure(error) {
  if (error instanceof RestError) return error;
  if (error.errcode === UNIQUE || error.errcode === PRIMARY_KEY)
    return new RestError(409, '23505', 'duplicate');
  if (error.errcode === FOREIGN_KEY) return new RestError(409, '23503', 'missing reference');
  if (error.errcode === CHECK) return new RestError(400, '23514', 'invalid value');
  if (error.errcode === NOT_NULL) return new RestError(400, '23502', 'missing value');
  throw error;
}

function handle(claims, name, method, params, headers, body) {
  if (name.startsWith('rpc/')) {
    const result = callProcedure(claims, name.slice('rpc/'.length), body ?? {});
    return result === undefined ? { status: 204 } : { status: 200, body: result };
  }
  if (!Object.hasOwn(catalog.tables, name)) throw new RestError(404, 'PGRST205', 'unknown table');
  if (claims.role !== 'service_role' && !POLICIES[name]) throw denied();
  const prefer = headers.prefer ?? '';
  const scopes = parseQuery(params);
  const nodes = parseSelect(scopes['']?.select ?? '*');
  let rows;
  if (method === 'HEAD') {
    const where = whereOf(claims, name, 't', nodes, scopes, '');
    const { total } = get(
      `select count(*) as total from ${id(name)} t where ${where.sql}`,
      ...where.params,
    );
    return { status: 200, headers: { 'content-range': `*/${total}` } };
  }
  if (method === 'GET') rows = read(claims, name, nodes, scopes);
  else if (method === 'POST' || method === 'PATCH' || method === 'DELETE') {
    rows = write(claims, method, name, nodes, scopes, prefer, body);
  } else throw new RestError(405, 'PGRST117', 'unsupported method');
  if (rows === undefined) return { status: method === 'POST' ? 201 : 204 };
  if (headers.accept?.includes('vnd.pgrst.object')) {
    if (rows.length !== 1) throw new RestError(406, 'PGRST116', 'not a single row');
    [rows] = rows;
  }
  return { status: method === 'POST' ? 201 : 200, body: rows };
}

export function rest(claims, name, method, params, headers, body) {
  catalog ??= loadCatalog();
  try {
    return transaction(claims, () => handle(claims, name, method, params, headers, body));
  } catch (error) {
    const { status, code, message } = failure(error);
    return { status, body: { code, message, details: null, hint: null } };
  }
}

/** 바뀐 줄을 그 사람이 볼 수 있으면 돌려준다. 실시간 알림이 쓴다. */
export function visibleRow(claims, table, rowId) {
  catalog ??= loadCatalog();
  return transaction(claims, () => {
    const extra = { sql: 't.id = ?', params: [rowId] };
    return read(claims, table, [{ column: '*', as: '*' }], {}, '', extra)[0] ?? null;
  });
}

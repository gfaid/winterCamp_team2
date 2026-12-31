// SQLite에는 참/거짓, 시각, 목록이 따로 없다. 표에 적은 열 종류를 보고 앱이 쓰는 값과 서로 바꾼다.
export class RestError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

const invalid = () => new RestError(400, '22P02', 'invalid value');

const PATTERNS = {
  UUID: /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
  DATE: /^\d{4}-\d{2}-\d{2}$/,
};

/** 앱이 보낸 값 → SQLite에 넣을 값 */
export function toDb(value, type) {
  if (value === null || value === undefined) return null;
  if (type === 'JSON') return JSON.stringify(value);
  if (type === 'BOOLEAN') {
    if (value === true || value === 'true') return 1;
    if (value === false || value === 'false') return 0;
    throw invalid();
  }
  if (type === 'TIMESTAMP') {
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) throw invalid();
    return time.toISOString();
  }
  if (type === 'INTEGER' || type === 'REAL') {
    const number = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
    if (!Number.isFinite(number) || (type === 'INTEGER' && !Number.isInteger(number))) {
      throw invalid();
    }
    return number;
  }
  if (typeof value === 'object') throw invalid();
  const text = String(value);
  if (PATTERNS[type] && !PATTERNS[type].test(text)) throw invalid();
  return type === 'UUID' ? text.toLowerCase() : text;
}

/** SQLite에서 읽은 값 → 앱에 보낼 값 */
export function fromDb(value, type) {
  if (value === null) return null;
  if (type === 'JSON') return JSON.parse(value);
  if (type === 'BOOLEAN') return value === 1;
  return value;
}

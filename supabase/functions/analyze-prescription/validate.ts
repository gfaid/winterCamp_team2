// LLM이 옮긴 약 목록에서 "행에 없는 내용"을 걸러 낸다. 이름은 표시하고, 나머지 값은 비운다.
import { maskPersonalInfo } from "./mask.ts";
import type { FoundMedicine, LlmOutput, Row } from "./schema.ts";

const MAX_MEDICINES = 60;
const MAX_ROWS = 10; // 약 하나가 이보다 많은 행을 근거로 댈 일은 없다
const MAX_PIECES = 3; // 이름이 나뉠 수 있는 행 수
const MAX_NAME = 100;
const MAX_DOSAGE = 30;
const MAX_INSTRUCTION = 100;

/** 함량의 단위. 횟수나 일수로 착각하지 않게 한다. */
const STRENGTH = /^(?:m?g|mcg|[uμµ]g|ml|cc|iu|㎎|㎖|㎍|밀리|마이크로|그램|그람|%)/;
/** 다른 칸의 단위가 붙은 숫자는 횟수나 일수가 아니다. */
const NOT_TIMES = /^(?:일|주|정|캡슐|포|분|시간)/;
const NOT_DAYS = /^(?:회|번|정|캡슐|포|분|시간)/;
const KOREAN_TIMES = ["한", "두", "세", "네"];

/**
 * 비교용 글자. 대소문자, 띄어쓰기, 문장 부호를 없앤다.
 * 숫자 사이는 남겨서 "1.5"와 "15", "5 1"과 "51"을 구분한다.
 */
function normalize(text: string): string {
  return text.toLowerCase()
    .replace(/(?<=\d)[^\p{L}\p{N}%]+(?=\d)/gu, (gap) => gap === "." || gap === "/" ? gap : "|")
    .replace(/(?<!\d)[./|]|[./|](?!\d)|[^\p{L}\p{N}./|%]/gu, "");
}

/** 숫자의 중간을 자르지 않고 들어 있는 자리. 없으면 -1 ("50mg"에는 "5"가 없다) */
function indexOfWhole(text: string, part: string): number {
  if (!part) return -1;
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
    const cutsStart = /^\d/.test(part) && /[\d.]$/.test(text.slice(0, at));
    const cutsEnd = /\d$/.test(part) && /^[\d.]/.test(text.slice(at + part.length));
    if (!cutsStart && !cutsEnd) return at;
  }
  return -1;
}

type NameMatch = { nameRows: number[]; rest: string[] };

/**
 * 이름이 행에 그대로 있는지 본다. 여러 행에 나뉜 이름은 행마다 한 조각씩 차례로 찾는다.
 * rest는 이름을 뺀 나머지 글자로, 이름 속 숫자를 횟수나 일수로 세지 않는 데 쓴다.
 */
function matchName(name: string, texts: string[], from = 0, pieces = MAX_PIECES): NameMatch | null {
  if (pieces === 0) return null;
  for (let i = from; i < texts.length; i++) {
    const text = texts[i] ?? "";
    for (let length = name.length; length >= Math.min(2, name.length); length--) {
      const piece = name.slice(0, length);
      const at = indexOfWhole(text, piece);
      if (at < 0) continue;
      const rest = texts.with(i, `${text.slice(0, at)}|${text.slice(at + length)}`);
      if (length === name.length) return { nameRows: [i], rest };
      const next = matchName(name.slice(length), rest, i + 1, pieces - 1);
      if (next) return { nameRows: [i, ...next.nameRows], rest: next.rest };
    }
  }
  return null;
}

/** 숫자와 바로 뒤의 글자 */
const numbersIn = (text: string) =>
  [...text.matchAll(/(\d+(?:\.\d+)?)([\p{L}%]*)/gu)].map((m) => ({
    value: Number(m[1]),
    unit: m[2] ?? "",
  }));

const isStrength = (unit: string) => STRENGTH.test(unit);

function keepCount(
  value: number | null,
  texts: string[],
  max: number,
  otherUnit: RegExp,
): number | null {
  if (value === null || !Number.isInteger(value) || value < 1 || value > max) return null;
  const written = texts.flatMap(numbersIn)
    .some((n) => n.value === value && !isStrength(n.unit) && !otherUnit.test(n.unit));
  return written ? value : null;
}

function keepTimes(value: number | null, texts: string[]): number | null {
  const korean = KOREAN_TIMES[(value ?? 0) - 1];
  // "한 번에 1정"은 횟수가 아니므로 "하루 한 번"처럼 적힌 것만 센다.
  const spelled = korean !== undefined &&
    texts.some((text) => new RegExp(`(?:하루|매일|1일)에?${korean}번`).test(text));
  return spelled ? value : keepCount(value, texts, 24, NOT_TIMES);
}

/** 숫자가 행에 없으면 비운다. 단위("정")만 행에 없으면 숫자만 남긴다. */
function keepDosage(value: string, texts: string[], rest: string[]): string {
  const dosage = normalize(value);
  // "5mL"는 이름 속 함량에서도 찾고, "1정"은 이름과 함량을 뺀 숫자에서만 찾는다.
  const grounded = numbersIn(dosage).every(({ value: number, unit }) =>
    isStrength(unit)
      ? texts.flatMap(numbersIn).some((n) => n.value === number && isStrength(n.unit))
      : rest.flatMap(numbersIn).some((n) => n.value === number && !isStrength(n.unit))
  );
  const fraction = dosage.match(/[\d.]+\/[\d.]+/)?.[0];
  if (!grounded || (fraction && !texts.some((text) => indexOfWhole(text, fraction) >= 0))) {
    return "";
  }

  const words = dosage.match(/[\p{L}%]+/gu) ?? [];
  if (words.every((word) => texts.some((text) => text.includes(word)))) return value.trim();
  return value.match(/\d+(?:[./]\d+)?/)?.[0] ?? "";
}

/** 낱말이 모두 행에 적혀 있을 때만 남긴다. */
function keepInstruction(value: string, texts: string[]): string {
  const words = value.split(/[\s,·/()]+/).map(normalize).filter(Boolean);
  return words.every((word) => texts.some((text) => indexOfWhole(text, word) >= 0))
    ? value.trim()
    : "";
}

type Checked = { medicine: FoundMedicine; name: string; nameRowIds: number[] };

function check(found: FoundMedicine, rows: Map<number, string>): Checked | null {
  const name = normalize(found.name);
  const rowIds = [...new Set(found.rowIds)].filter((id) => rows.has(id)).slice(0, MAX_ROWS);
  if (!name || rowIds.length === 0) return null;

  // 행의 순서대로 놓아야 나뉜 이름을 이어 볼 수 있다.
  const order = [...rows.keys()];
  rowIds.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const texts = rowIds.map((id) => rows.get(id) ?? "");
  const match = matchName(name, texts);
  const rest = match?.rest ?? texts;

  return {
    name,
    nameRowIds: match ? match.nameRows.flatMap((i) => rowIds[i] ?? []) : rowIds,
    medicine: {
      name: found.name.trim().slice(0, MAX_NAME),
      dosage: keepDosage(found.dosage, texts, rest).slice(0, MAX_DOSAGE),
      timesPerDay: keepTimes(found.timesPerDay, rest),
      days: keepCount(found.days, rest, 365, NOT_DAYS),
      instruction: keepInstruction(found.instruction, texts).slice(0, MAX_INSTRUCTION),
      rowIds,
      uncertain: found.uncertain || !match || found.name.trim().length > MAX_NAME,
    },
  };
}

/** 같은 행의 같은 약인지. 용법 행을 함께 쓰는 다른 약이나, 다른 행에 또 적힌 약은 남긴다. */
const isDuplicate = (a: Checked, b: Checked) =>
  (a.name.includes(b.name) || b.name.includes(a.name)) &&
  a.nameRowIds.some((id) => b.nameRowIds.includes(id));

export function validateMedicines(output: LlmOutput, rows: Row[]): FoundMedicine[] {
  const texts = new Map(rows.map((row) => [row.id, normalize(row.text)]));
  const kept: Checked[] = [];
  for (const found of output.medicines) {
    const checked = check(found, texts);
    if (checked && !kept.some((other) => isDuplicate(checked, other))) kept.push(checked);
  }
  return kept.slice(0, MAX_MEDICINES).map(({ medicine }) => medicine);
}

// ───────── 사진을 보고 옮긴 답 ─────────

const MIN_SIMILARITY = 0.7;

/** 이름의 글자가 행에 차례대로 얼마나 나오는지 (0~1, 최장 공통 부분 수열) */
function similarity(name: string, text: string): number {
  let previous = new Array<number>(text.length + 1).fill(0);
  for (const letter of name) {
    const current = [0];
    for (let i = 1; i <= text.length; i++) {
      current[i] = text[i - 1] === letter
        ? (previous[i - 1] ?? 0) + 1
        : Math.max(previous[i] ?? 0, current[i - 1] ?? 0);
    }
    previous = current;
  }
  return name.length === 0 ? 1 : (previous[text.length] ?? 0) / name.length;
}

/**
 * 사진에서 읽은 이름과 휴대폰이 읽은 글자가 서로 뒷받침하는지 본다.
 * 글자 한둘은 휴대폰이 잘못 읽을 수 있지만, 함량의 숫자가 다르면 사용자가 확인해야 한다.
 */
function supported(name: string, texts: string[]): boolean {
  if (matchName(name, texts)) return true;
  const written = texts.flatMap(numbersIn).map((n) => n.value);
  const letters = (text: string) => text.replace(/[^\p{L}]/gu, "");
  return numbersIn(name).every((n) => written.includes(n.value)) &&
    similarity(letters(name), letters(texts.join(""))) >= MIN_SIMILARITY;
}

const inRange = (value: number | null, max: number) =>
  value !== null && Number.isInteger(value) && value >= 1 && value <= max ? value : null;

/**
 * 휴대폰이 놓친 칸도 사진에는 있으므로 값은 비우지 않고 범위만 본다.
 * 이름은 행과 맞지 않으면 불확실로 표시한다. 모든 값은 사용자가 확인하기 전까지 "확인 안 됨"이다.
 */
export function validatePhotoMedicines(output: LlmOutput, rows: Row[]): FoundMedicine[] {
  const texts = new Map(rows.map((row) => [row.id, normalize(row.text)]));
  const kept: Checked[] = [];
  for (const raw of output.medicines) {
    // 가리지 못한 개인정보를 옮겼을 때를 대비해 한 번 더 가린다.
    const clean = (value: string, max: number) => maskPersonalInfo(value).trim().slice(0, max);
    const name = normalize(raw.name);
    if (!name) continue;
    const rowIds = rows.map((row) => row.id).filter((id) => raw.rowIds.includes(id))
      .slice(0, MAX_ROWS);
    const checked: Checked = {
      name,
      nameRowIds: rowIds,
      medicine: {
        name: clean(raw.name, MAX_NAME),
        dosage: clean(raw.dosage, MAX_DOSAGE),
        timesPerDay: inRange(raw.timesPerDay, 24),
        days: inRange(raw.days, 365),
        instruction: clean(raw.instruction, MAX_INSTRUCTION),
        rowIds,
        uncertain: raw.uncertain || raw.name.trim().length > MAX_NAME ||
          !supported(name, rowIds.map((id) => texts.get(id) ?? "")),
      },
    };
    if (!kept.some((other) => isDuplicate(checked, other))) kept.push(checked);
  }
  return kept.slice(0, MAX_MEDICINES).map(({ medicine }) => medicine);
}

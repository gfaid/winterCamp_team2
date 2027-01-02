// 약봉투에서 읽은 줄들로 약 이름, 성분명, 조제일, 복용 일수를 찾는다.
// 실제 약봉투는 한 장만 보고 만든 규칙이다. 애매하면 채우지 않고 사용자가 적게 한다.
import { isValidDate } from '@/features/records/model/format';
import type { ReadLine } from '@/features/records/scan/readLine';

import type { Draft, MedicineDraft } from './course';
import { durNames } from './dur';

export type BagReading = {
  /** 얼마나 확실하게 읽었는지. 0부터 1까지 */
  score: number;
  draft: Draft;
  /** 글자는 읽었지만 약 이름이 없었는지 */
  noMedicine?: boolean;
};

/**
 * 임시 값. 실제 약봉투로 시험한 뒤 정한다.
 * 깨끗한 가상 약봉투를 ML Kit가 모두 맞게 읽었을 때도 약 이름의 점수가 0.79였다.
 */
export const PASS_SCORE = 0.6;

export const READ_NOTE =
  '사진에서 읽은 내용이에요. 잘못 읽었거나 빠진 약이 없는지 약봉투와 꼭 비교해 주세요.';

const middle = ({ frame }: ReadLine) => frame.y + frame.height / 2;
const right = ({ frame }: ReadLine) => frame.x + frame.width;

/** 바로 왼쪽 칸. 높이가 비슷하고, 영수증과 복약안내처럼 떨어진 칸은 아니어야 한다. */
function leftCell(line: ReadLine, lines: ReadLine[]): ReadLine | undefined {
  return lines
    .filter(
      (other) =>
        other !== line &&
        other.frame.x < line.frame.x &&
        line.frame.x - right(other) < line.frame.height * 10 &&
        Math.abs(middle(other) - middle(line)) <
          Math.min(other.frame.height, line.frame.height) / 2,
    )
    .sort((a, b) => right(b) - right(a))[0];
}

const DATE = /^[\s:.]*(\d{4}|\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/;
const DISPENSED = /조\s*제\s*(?:일\s*자?|년\s*월\s*일)/;
function toDate(text: string): string | null {
  const [, year = '', month = '', day = ''] = DATE.exec(text) ?? [];
  const date = `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isValidDate(date) ? date : null;
}
/** "조제일" 바로 뒤나 바로 오른쪽 칸의 날짜만 쓴다. 생년월일이나 다음 내방일을 잘못 넣지 않는다. */
function findDate(lines: ReadLine[]): { date: string; line: ReadLine } | null {
  for (const line of lines) {
    const label = DISPENSED.exec(line.text);
    const date = label && toDate(line.text.slice(label.index + label[0].length));
    if (date) return { date, line };
  }
  for (const line of lines) {
    const date = toDate(line.text);
    if (date && DISPENSED.test(leftCell(line, lines)?.text ?? '')) return { date, line };
  }
  return null;
}

/** "5일분", "5일치", "5일간". "1일 3회"는 복용 일수가 아니다. */
function daysIn(text: string): string | null {
  const days = /(\d{1,3})\s*일\s*(?:분|치|간)/.exec(text)?.[1] ?? null;
  // "1정씩3회3일분"에서 "회"를 못 읽으면 "33일분"처럼 보인다. 그럴 때는 쓰지 않는다.
  const glued = /(?:정|포|캡슐|씩)[^\s\d회]{0,2}\d{2,3}\s*일/.test(text);
  return glued ? null : days;
}
/** 표의 마지막 칸이 일수일 때: 한 번에 먹는 양, 하루 횟수, 일수 */
const daysInTable = (text: string) =>
  /(?:^|\s)\d+(?:\.\d+)?\s+\d{1,2}\s+(\d{1,3})\s*$/.exec(text)?.[1] ?? null;

/** 줄 맨 앞의 약 이름. 설명에 섞인 "제산제" 같은 말을 약으로 보지 않는다. */
const PRODUCT =
  /^[가-힣A-Za-z][가-힣A-Za-z0-9·-]*?(?:정|캡슐|시럽|현탁액|내복액|과립|산|액|연고|크림|점안액|패치)(?=[\d\s()[\],./]|$)(?:\s*\d[\d.,/]*\s*(?:mg|㎎|mcg|㎍|g|ml|㎖|밀리그[램람]|마이크로그[램람]|그[램람]|밀리리터)(?![A-Za-z]))?/i;
/** 이름 앞에 붙는 번호, 기호, "[급여]" 같은 짧은 표시와 표의 제목 */
const BEFORE_NAME = /^(?:\s|\d{1,2}[.)]|[·•*-]|[([][가-힣]{1,4}[)\]]|약\s*품\s*명\s*:?)+/;
/** 약이 아닌데 이름 모양이 비슷한 말과, 가져오지 않는 개인정보 */
const NOT_MEDICINE =
  /금액|총액|잔액|납액|부담|예정|일정|계산|수정|환자|성명|생년월일|의사|약사|병원|의원|약국|전화|주소|제산(?:제|$)/;

/** 괄호 안의 성분명. 대괄호에는 효능이 적히기도 해서 자료에 있는 이름만 쓴다. */
function ingredientIn(rest: string): string {
  const [, open, text = ''] =
    /^\s*([([])\s*([가-힣A-Za-z][가-힣A-Za-z\s,·-]*)[)\]]/.exec(rest) ?? [];
  const effect = /(?:제|약)$/.test(text.trim()); // 해열진통제, 감기약
  return !effect && (open === '(' || durNames(text).length > 0) ? text.trim() : '';
}

function medicineIn(line: ReadLine, lines: ReadLine[]): MedicineDraft | null {
  const text = line.text.replace(BEFORE_NAME, '');
  if (NOT_MEDICINE.test(text) || NOT_MEDICINE.test(leftCell(line, lines)?.text ?? '')) return null;
  let name = PRODUCT.exec(text)?.[0];
  // "타이레놀 500mg"처럼 제형이 없으면 자료에 있는 이름만 약으로 본다.
  if (!name) {
    const word = /^[^\s([]+/.exec(text)?.[0] ?? '';
    if (/[가-힣]{2}/.test(word) && durNames(word).length > 0) name = word;
  }
  if (!name) return null;
  return {
    name: name.trim().slice(0, 60),
    ingredient: ingredientIn(text.slice(name.length)),
    days: '',
  };
}

type Found = { line: ReadLine; medicine: MedicineDraft; used: ReadLine[] };
type Cell = { days: string; line: ReadLine };

/** 영수증과 복약안내처럼 약 목록이 옆으로 나란히 있으면 나눈다. */
function toLists(found: Found[]): Found[][] {
  const lists: Found[][] = [];
  for (const item of [...found].sort((a, b) => a.line.frame.x - b.line.frame.x)) {
    const list = lists.at(-1);
    if (list && item.line.frame.x < Math.max(...list.map(({ line }) => right(line)))) {
      list.push(item);
    } else lists.push([item]);
  }
  return lists.map((list) => list.sort((a, b) => middle(a.line) - middle(b.line)));
}

/**
 * 약 이름과 오른쪽 칸을 짝짓는다. 사진이 기울면 칸이 모두 비슷하게 위나 아래로 밀리므로,
 * 가장 많이 맞는 만큼 밀어 본다. 한 줄 가까이 밀렸을 수도 있으면 다른 약의 일수일 수 있어 쓰지 않는다.
 */
function matchCells(list: Found[], cells: Cell[]): Map<Found, Cell> {
  const gaps = list.slice(1).map((item, i) => middle(item.line) - middle(list[i]!.line));
  const gap = Math.min(...gaps.filter((value) => value > 0), list[0]!.line.frame.height * 2);
  const tryShift = (shift: number) => {
    const pairs = new Map<Found, Cell>();
    let error = Math.abs(shift) / 10;
    for (const item of list) {
      const distance = (cell: Cell) => Math.abs(middle(cell.line) - shift - middle(item.line));
      const [near] = [...cells].sort((a, b) => distance(a) - distance(b));
      if (near && distance(near) < gap / 4) {
        pairs.set(item, near);
        error += distance(near);
      }
    }
    return { pairs, error };
  };
  let best = tryShift(0);
  let outside = 0;
  for (const cell of cells) {
    for (const item of list) {
      const shift = middle(cell.line) - middle(item.line);
      if (Math.abs(shift) > gap * 1.1) continue;
      const result = tryShift(shift);
      if (Math.abs(shift) > gap / 2) outside = Math.max(outside, result.pairs.size);
      else if (
        result.pairs.size > best.pairs.size ||
        (result.pairs.size === best.pairs.size && result.error < best.error)
      ) {
        best = result;
      }
    }
  }
  return outside > best.pairs.size ? new Map() : best.pairs;
}

/** "일수"라고 적힌 칸 아래의 숫자들 */
function daysColumn(header: ReadLine, lines: ReadLine[]): Cell[] {
  const at = header.text.search(/일\s*수/);
  const center = header.frame.x + ((at + 1) / header.text.length) * header.frame.width;
  const numbers = lines
    .filter((line) => /^[\d.\s]+$/.test(line.text) && middle(line) > middle(header))
    .flatMap((line) => {
      const parts = line.text.trim().split(/\s+/);
      const days = parts.at(-1)!;
      if (!/^[1-9]\d{0,2}$/.test(days)) return [];
      const x =
        parts.length > 1
          ? right(line) - line.frame.height / 3
          : line.frame.x + line.frame.width / 2;
      return [{ days, line, away: Math.abs(x - center) }];
    });
  const nearest = Math.min(...numbers.map(({ away }) => away));
  if (nearest > header.frame.height * 4) return [];
  return numbers.filter(({ away, line }) => away <= nearest + line.frame.height);
}

function fillDays(list: Found[], lines: ReadLine[], end: number) {
  const first = list[0]!.line;
  const last = list.at(-1)!.line;
  const start = Math.min(...list.map(({ line }) => line.frame.x));
  const inside = lines.filter(
    (line) => right(line) > start && line.frame.x < end && !list.some((item) => item.line === line),
  );
  const header = inside
    .filter((line) => /일\s*수/.test(line.text) && middle(line) < middle(first))
    .sort((a, b) => middle(b) - middle(a))[0];
  const written = inside.flatMap((line) => {
    const days = daysIn(line.text);
    return days ? [{ days, line }] : [];
  });
  const beside = written.filter(
    ({ line }) =>
      line.frame.x > start + first.frame.height &&
      middle(line) > middle(first) - first.frame.height &&
      middle(line) < middle(last) + last.frame.height,
  );
  const matches = [
    matchCells(list, beside),
    matchCells(list, header ? daysColumn(header, inside) : []),
  ];
  // 약마다 적히지 않고 봉투에 한 번만 적힌 일수
  const common = new Set(written.filter((cell) => !beside.includes(cell)).map(({ days }) => days));
  const [only = ''] = common.size === 1 ? common : [];

  for (const item of list) {
    const own = daysIn(item.line.text) ?? (header ? daysInTable(item.line.text) : null);
    const cell = matches.map((match) => match.get(item)).find(Boolean);
    item.medicine.days = own ?? cell?.days ?? only;
    if (!own && cell) item.used.push(cell.line);
  }
}

/** 영수증과 복약안내에 똑같이 적힌 약은 하나로 합친다. 일수가 서로 다르면 비워 둔다. */
function mergeLists(lists: Found[][]): Found[] {
  const key = ({ medicine }: Found) => medicine.name.replace(/\s/g, '').toLowerCase();
  const merged: Found[] = [];
  for (const list of lists) {
    const before = [...merged];
    for (const item of list) {
      const same = before.find((other) => {
        const [a = '', b = ''] = [key(other), key(item)].sort((x, y) => x.length - y.length);
        return a === b || (b.startsWith(a) && /^\d/.test(b.slice(a.length))); // 한쪽에만 용량이 적힘
      });
      if (!same) {
        merged.push(item);
        continue;
      }
      const [a, b] = [same.medicine, item.medicine];
      same.medicine = {
        name: key(item).length > key(same).length ? b.name : a.name,
        ingredient: a.ingredient || b.ingredient,
        days: a.days && b.days && a.days !== b.days ? '' : a.days || b.days,
      };
      // 같은 이름을 두 번 읽었으니 더 잘 읽은 쪽의 점수를 쓴다.
      if (worst(item.used) > worst(same.used)) same.used = item.used;
    }
  }
  return merged;
}
const worst = (lines: ReadLine[]) => Math.min(...lines.map(({ score }) => score ?? 0));

export function parseBag(lines: ReadLine[]): BagReading {
  const found = lines.flatMap((line): Found[] => {
    const medicine = medicineIn(line, lines);
    return medicine ? [{ line, medicine, used: [line] }] : [];
  });
  const lists = toLists(found);
  lists.forEach((list, i) => {
    const next = lists[i + 1];
    fillDays(list, lines, next ? Math.min(...next.map(({ line }) => line.frame.x)) : Infinity);
  });
  const medicines = mergeLists(lists);
  const dispensed = findDate(lines);
  const used = [...medicines.flatMap((item) => item.used), ...(dispensed ? [dispensed.line] : [])];
  return {
    // 쓴 줄 가운데 가장 자신 없는 줄의 점수. 약을 하나도 못 찾았거나 점수가 없으면 0
    score: medicines.length === 0 ? 0 : worst(used),
    draft: {
      dispensedOn: dispensed?.date ?? '',
      medicines: medicines.map(({ medicine }) => medicine),
    },
    noMedicine: lines.length > 0 && medicines.length === 0,
  };
}

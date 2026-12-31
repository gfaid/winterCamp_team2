// 글자 인식 결과를 처방전의 행으로 묶고, 약이 적힌 행을 배치와 모양으로 고른다.
import type { OcrLine, OcrPage, Point, Quad, Row, SafeArea } from './types';

const middle = (line: OcrLine) => line.box.y + line.box.height / 2;
const center = (line: OcrLine) => line.box.x + line.box.width / 2;

/** 긴 줄일수록 기울기가 정확하다. 이보다 짧은 줄("1", "3")은 쓰지 않는다. */
const LONG_LINE = 3;
/** 전체와 이만큼 넘게 다른 기울기는 잘못 잰 것으로 본다. */
const SLOPE_OUTLIER = 0.06;

type Tilt = {
  /** 사진 위의 점을 가운데 세로선 위의 높이로 옮긴다. 같은 행이면 같은 값이 된다. */
  flatten: (point: Point) => number;
  /** 가운데 세로선 위의 높이를 x에서의 높이로 되돌린다. */
  restore: (x: number, flat: number) => number;
};

/**
 * 손으로 찍은 사진은 조금 기울고, 비스듬히 찍으면 위아래의 기울기도 다르다.
 * 그래서 높이 y에서의 기울기를 a + b·y로 어림한다.
 */
function measureTilt({ width, height, lines }: OcrPage): Tilt {
  const long = lines.flatMap((line) =>
    line.slope !== null && line.box.width >= line.box.height * LONG_LINE
      ? [{ slope: line.slope, y: middle(line), weight: line.box.width }]
      : [],
  );
  let half = long.reduce((sum, { weight }) => sum + weight, 0) / 2;
  const typical = [...long]
    .sort((p, q) => p.slope - q.slope)
    .find(({ weight }) => (half -= weight) <= 0);
  if (!typical) return { flatten: ({ y }) => y, restore: (_, flat) => flat };

  const used = long.filter(({ slope }) => Math.abs(slope - typical.slope) <= SLOPE_OUTLIER);
  const total = used.reduce((sum, { weight }) => sum + weight, 0);
  const mean = (value: (line: (typeof used)[number]) => number) =>
    used.reduce((sum, line) => sum + value(line) * line.weight, 0) / total;
  const meanY = mean(({ y }) => y);
  const meanSlope = mean(({ slope }) => slope);
  const spread = mean(({ y }) => (y - meanY) ** 2);
  // 글자가 한곳에 몰려 있으면 위아래의 차이를 알 수 없다.
  const b =
    used.length >= 4 && Math.sqrt(spread) > height * 0.07
      ? mean(({ y, slope }) => (y - meanY) * (slope - meanSlope)) / spread
      : 0;
  const a = meanSlope - b * meanY;
  // dy/dx = a + b·y 를 따라 distance만큼 옆으로 간 높이
  const follow = (y: number, distance: number) =>
    y + (a + b * y) * (b === 0 ? distance : Math.expm1(b * distance) / b);
  return {
    flatten: ({ x, y }) => follow(y, width / 2 - x),
    restore: (x, flat) => follow(flat, x - width / 2),
  };
}

/** 표의 칸은 따로 읽히는 일이 많다. 높이가 겹치는 줄을 한 행으로 합친다. */
export function groupRows(page: OcrPage): Row[] {
  const groups: OcrLine[][] = [];
  const { flatten } = measureTilt(page);
  const lines = page.lines
    .filter((line) => line.text.trim() !== '')
    .map((line) => {
      const y = flatten({ x: center(line), y: middle(line) }) - line.box.height / 2;
      return { ...line, box: { ...line.box, y } };
    });
  for (const line of [...lines].sort((a, b) => middle(a) - middle(b))) {
    const last = groups.at(-1);
    if (last && sameRow(last, line)) last.push(line);
    else groups.push([line]);
  }
  let inTable = false;
  return groups.map((group, id) => {
    const text = joinText(group.sort((a, b) => a.box.x - b.box.x));
    if (HEADING.test(text)) inTable = true;
    else if (TABLE_END.test(text)) inTable = false;
    return {
      id,
      text,
      lines: group,
      looksLikeMedicine: looksLikeMedicine(text) || (inTable && hasAmounts(text)),
    };
  });
}

const joinText = (lines: OcrLine[]) =>
  lines
    .map((line) => line.text.trim())
    .join(' ')
    .replace(/\s+/g, ' ');

function sameRow(group: OcrLine[], line: OcrLine): boolean {
  const level = group.reduce((sum, item) => sum + middle(item), 0) / group.length;
  const height = Math.min(line.box.height, ...group.map((item) => item.box.height));
  if (Math.abs(middle(line) - level) > height / 2) return false;
  // 옆으로 겹치면 위아래로 붙은 다른 행이다.
  return group.every(
    ({ box }) =>
      Math.min(box.x + box.width, line.box.x + line.box.width) - Math.max(box.x, line.box.x) <
      Math.min(box.width, line.box.width) / 2,
  );
}

const DRUG_CODE = /(^|\D)\d{9}(\D|$)/;
const FORM =
  /[가-힣A-Za-z]{2,}(정|캡슐|캅셀|시럽|현탁액|건조시럽|과립|산|연고|크림|겔|로션|패[치취]|좌제|점안액|점이액|액|주)(?![가-힣])/;
const STRENGTH =
  /\d\s*(mg|㎎|mcg|㎍|µg|ug|g|ml|㎖|iu|%|밀리그[램람]|마이크로그[램람]|그[램람]|밀리리터)/i;
/** 1회 투약량, 횟수, 일수처럼 끝에 이어지는 숫자 */
const AMOUNTS = /(\s\d{1,3}(\.\d+)?\s*(정|캡슐|포|회|일|일분|ml)?){2,}/i;
const TABLE_END = /(이하\s*여백|사용\s*기간|조제\s*시|비\s*고)/;
const HEADING = /(명칭|투약량|투여횟수|투약일수|조제내역)/;

/** 이름이 심하게 뭉개져도 표 안에서 숫자 칸이 이어지면 약 행으로 센다. */
const hasAmounts = (text: string) =>
  !HEADING.test(text) && AMOUNTS.test(text) && /[가-힣A-Za-z]/.test(text);

export function looksLikeMedicine(text: string): boolean {
  if (HEADING.test(text)) return false;
  if (DRUG_CODE.test(text)) return /[가-힣A-Za-z]{2,}/.test(text);
  return FORM.test(text) && (STRENGTH.test(text) || AMOUNTS.test(text));
}

/** 숫자 칸 옆에 적히는 말. 이것만 남으면 약 이름이 없는 행이다. */
const USAGE =
  /식사|식후|식전|직후|직전|즉시|아침|점심|저녁|취침|자기|하루|매일|시간|필요시|경구|캡슐|밀리리터|ml|[매전후분일회번정포]/gi;

/** 이름 없이 양, 횟수, 일수, 용법만 있는 행. 표의 칸이 이름과 따로 읽히면 생긴다. */
export const isAmountsOnly = (text: string) =>
  !DRUG_CODE.test(text) && !/[가-힣A-Za-z]{2,}/.test(text.replace(USAGE, ' '));

const PRIVATE_LABEL =
  /(환자|성\s*명|주민|전화|휴대폰|팩스|FAX|e-?mail|이메일|주\s*소|면허|의사|약사|의료기관|요양기관|질병|교부|발급|서명|날인|보험|증\s*번호)/i;

/** 서버 함수가 받는 한도 */
const MAX_ROWS = 150;
const MAX_TEXT = 300;

/** 이름표가 붙은 줄은 약 이름과 함량이 함께 있을 때만 약으로 본다. */
const isPrivateLine = (text: string) =>
  maskPrivate(text) !== text ||
  (PRIVATE_LABEL.test(text) && !(FORM.test(text) && STRENGTH.test(text)));

type Band = { top: number; bottom: number };

function bandOf(lines: OcrLine[]): Band {
  return {
    top: Math.min(...lines.map(({ box }) => box.y)),
    bottom: Math.max(...lines.map(({ box }) => box.y + box.height)),
  };
}

function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

/**
 * AI에 보낼 부분을 정한다. 개인정보를 찾아 지우는 대신 약 표가 있는 띠만 남긴다.
 * 띠 안에도 개인정보로 보이는 행이 있으면 그 행을 가린다. 약 행이 없으면 null이고 아무것도 보내지 않는다.
 * 처방전마다 모양이 달라 모두 걸러진다고 보장하지는 못한다.
 */
export function safeArea(page: OcrPage, rows: Row[]): SafeArea | null {
  const marked = rows.map((row) => {
    const text = joinText(row.lines.filter((line) => !isPrivateLine(line.text)));
    const medicine = row.looksLikeMedicine && (looksLikeMedicine(text) || hasAmounts(text));
    const labelled = PRIVATE_LABEL.test(row.text) || maskPrivate(row.text) !== row.text;
    return { ...row, ...bandOf(row.lines), text, medicine, hidden: !medicine && labelled };
  });
  type Marked = (typeof marked)[number];
  const isHeading = (row: Marked) => !row.hidden && HEADING.test(row.text);

  const medicines = marked.filter((row) => row.medicine);
  const first = medicines[0];
  const last = medicines.at(-1);
  if (!first || !last) return null;

  const lineHeight = median(medicines.flatMap((row) => row.lines.map(({ box }) => box.height)));
  // 이름표와 값의 높이가 조금 달라 따로 묶인 행("홍길동")도 함께 가린다.
  for (const row of marked.filter(({ hidden }) => hidden)) {
    for (const near of marked) {
      const gap = Math.abs(near.top + near.bottom - row.top - row.bottom) / 2;
      if (gap < lineHeight && !near.medicine && !isHeading(near)) near.hidden = true;
    }
  }

  const gaps = medicines.slice(1).map((row, index) => row.top - medicines[index]!.top);
  const pitch = Math.min(Math.max(median(gaps), lineHeight * 1.5), lineHeight * 3);
  const above = marked.slice(0, marked.indexOf(first));
  const below = marked.slice(marked.indexOf(last) + 1);

  const wall = above.findLast((row) => row.hidden);
  const heading = above.slice(wall ? above.indexOf(wall) + 1 : 0).find(isHeading);
  const start = heading ?? first;
  let top = start.top - (heading ? lineHeight / 2 : pitch * 1.5);
  if (wall) top = Math.max(top, (wall.bottom + start.top) / 2);

  const end = below.find((row) => row.hidden || TABLE_END.test(row.text));
  let bottom = last.bottom + pitch * 2;
  if (end) bottom = Math.min(bottom, (last.bottom + end.top) / 2);

  const { restore } = measureTilt(page);
  const quad = (left: number, right: number, band: Band): Quad => {
    const at = (x: number, flat: number): Point => ({ x, y: restore(x, flat) });
    return [at(left, band.top), at(right, band.top), at(right, band.bottom), at(left, band.bottom)];
  };
  // 종이 옆의 배경은 빼되, 읽지 못한 글자가 잘리지 않게 여유를 둔다.
  const left = Math.max(0, Math.min(...page.lines.map(({ box }) => box.x)) - pitch);
  const right = Math.min(
    page.width,
    Math.max(...page.lines.map(({ box }) => box.x + box.width)) + pitch,
  );
  const margin = lineHeight / 4;
  const grow = (band: Band): Band => ({ top: band.top - margin, bottom: band.bottom + margin });

  const inside = marked.filter((row) => row.bottom > top && row.top < bottom);
  return {
    keep: quad(left, right, { top, bottom }),
    hide: inside.flatMap((row) =>
      row.hidden
        ? [quad(left, right, grow(row))]
        : row.lines
            .filter((line) => isPrivateLine(line.text))
            .map((line) =>
              quad(
                line.box.x - lineHeight / 2,
                line.box.x + line.box.width + lineHeight / 2,
                grow(bandOf([line])),
              ),
            ),
    ),
    rows: inside
      .filter((row) => !row.hidden && row.text !== '')
      .slice(0, MAX_ROWS)
      .map(({ id, text }) => ({ id, text: maskPrivate(text).slice(0, MAX_TEXT) })),
  };
}

/** 보험 코드(9자리)는 0으로 시작해도 전화번호로 보지 않는다. */
export function maskPrivate(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[이메일]')
    .replace(/(^|\D)\d{6}\s*[-–—~]?\s*[1-8*][\d*]{6}(?!\d)/g, '$1[주민번호]')
    .replace(/(^|\D)0(?:2|\d{2})[-–.)\s]{0,2}\d{3,4}[-–.\s]?\d{4}(?!\d)/g, '$1[전화번호]');
}

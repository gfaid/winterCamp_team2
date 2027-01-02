// 사진에서 AI에 보낼 곳과 가릴 곳을 정한다. 약이 무엇인지는 고르지 않는다. 그 일은 AI가 사진을 보고 한다.
import type { OcrLine, OcrPage, Point, Quad, SafeArea } from './types';

const middle = (line: OcrLine) => line.box.y + line.box.height / 2;
const center = (line: OcrLine) => line.box.x + line.box.width / 2;

/** 긴 줄일수록 기울기가 정확하다. 이보다 짧은 줄("1", "3")은 쓰지 않는다. */
const LONG_LINE = 3;
/** 전체와 이만큼 넘게 다른 기울기는 잘못 잰 것으로 본다. */
const SLOPE_OUTLIER = 0.06;

/** 바로 세우지 못해 아직 눕거나 뒤집혔는가. 그러면 표의 위쪽이 어디인지 알 수 없어 가릴 수 없다. */
function isSideways({ lines }: OcrPage): boolean {
  const words = lines.filter((line) => line.text.replace(/\s+/g, '').length >= 4);
  return words.filter((line) => line.slope === null).length > words.length / 2;
}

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

/** 기울기를 편 줄. top과 bottom은 가운데 세로선 위의 높이다. */
type Line = {
  text: string;
  /** 띄어쓰기를 뺀 글자. 흔히 잘못 읽히는 글자는 바로잡는다. */
  key: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
};

const level = (line: Line) => (line.top + line.bottom) / 2;

function flatLines(page: OcrPage, { flatten }: Tilt): Line[] {
  return page.lines
    .filter((line) => line.text.trim() !== '')
    .map((line) => {
      const y = flatten({ x: center(line), y: middle(line) });
      return {
        text: line.text.trim(),
        key: line.text.replace(/\s+/g, '').replace(/악/g, '약').replace(/북약/g, '복약'),
        left: line.box.x,
        right: line.box.x + line.box.width,
        top: y - line.box.height / 2,
        bottom: y + line.box.height / 2,
      };
    })
    .sort((a, b) => a.top - b.top);
}

// ───────────── 글자의 종류 ─────────────

/** 의료기관 칸에도 "명칭"이 있으므로 그 말만으로는 약 표의 제목이 아니다. */
const NAME_HEADING = /약품(의?명|영|사[진관전])|^약품$/;
const OTHER_HEADINGS = [
  /복[가-힣]?안내/,
  /주의사항/,
  /효능/,
  /투[약여]량/,
  /횟수/,
  /일수/,
  /용법/,
  /약품/,
];
/** 종이의 제목. "조제약(복약안내)", "약제비 계산서"는 표 제목이 아니다. */
const TITLE = /조제약|영수증|계산서/;
/** 처방전에서 약 표가 끝나는 곳 */
const TABLE_END = /이하여백|사용기간|조제내역|주사제[처저]방|참고사항/;

const DRUG_CODE = /(^|\D)\d{9}(\D|$)/;
const FORM =
  /[가-힣A-Za-z]{2,}(정|캡슐|캅셀|시럽|현탁액|과립|연고|크림|로션|패[치취]|좌제|점안액|점비액)(?![가-힣])/;
const NOT_FORM = /(일|안|결|진|조|측|특|인|과|예|설|가|행|부|지|수|교|확|판|규|한|추)정(?![가-힣])/;
const STRENGTH =
  /\d\s*(mg|㎎|mcg|㎍|µg|ug|ml|㎖|iu|밀리그[램람]|마이크로그[램람]|밀리리터)(?![a-z])/i;

/** 영수증 칸 아래쪽에 약별 투약량, 횟수, 일수가 시작하는 줄 */
const AMOUNTS = /투[약여]량|횟수|일수/;
const FEW_DIGITS = /^\d{1,2}([.,]\d+)?(\s+\d{1,2}){0,2}$/;

/** 약봉투의 영수증 칸에 적히는 말 */
const RECEIPT =
  /영수증|계산서|약제비|본인부담|보험자|공단부담|비급여|수납|총액|합계|현금|카드|사업자|사업장|상호|발행일|승인번호|신분확인/;
/** 금액만 적힌 줄. 영수증 칸의 위쪽이 잘려 제목이 없어도 금액은 남는다. */
const MONEY = /^\d{1,3}[.,]\d{3}원?$/;
const isReceipt = ({ key }: Line) => RECEIPT.test(key) || MONEY.test(key);

/** 옆이나 뒤에 사람, 병원, 약국을 적는 이름표 */
const LABEL =
  /환자(명|성|정|이|:|$)|한자명|성명|이름[:：]|주민|생년월일|연령|나이|전화|휴대폰|연락처|팩스|(?<![a-z])(?:fax|tel)(?![a-z])|주소|면허|처방의(?!약)|의사(?:[:：성]|\s+[가-힣]{2,4}$)|약사|조제자|교부번호|의료기관|병원(정보|명)|발행기관|요양기관|피보험자|사업자|사업장|소재지|대표자|상호(?!작용)|차트|접수번호|등록번호|복약상담|e-?mail/i;
const FACILITY =
  /[가-힣]{2,}(의원|병원|약국|이비인후과|소아과|소아청소년과|정형외과|피부과|비뇨의학과|산부인과|보건소)/;
/** 도로명 주소와 호수. "가상로 160", "(가상빌딩) 423호" */
const ADDRESS = /[가-힣]{2,}(?<!으)(로|길)\d{1,4}(번길|[,(]|$)|(^|\D)\d{3,4}호($|[,)])/;
const AGE =
  /(?<![가-힣])(남|여)[/,(·]*만?\d{1,3}세?|\d{1,3}(세[/,)·]*|[/,)·]+)\(?(남|여)(?![가-힣])/;
/** 약 이름으로 보이는 줄. 약을 세는 데 쓰지 않고, 약이 있는 곳을 찾고 가리지 않게 하는 데만 쓴다. */
export const looksLikeName = (text: string) =>
  (DRUG_CODE.test(text) &&
    /[가-힣A-Za-z]{2,}/.test(text) &&
    !LABEL.test(text) &&
    !FACILITY.test(text)) ||
  STRENGTH.test(text) ||
  (FORM.test(text) && !NOT_FORM.test(text) && !/기관/.test(text));

/** "의사, 약사와 상의하세요"처럼 약을 설명하는 말 */
const ADVICE = /(하세요|마세요|십시오|습니다|상의|상담하|문의하|알리)/;

const isPrivate = ({ text, key }: Line) =>
  maskPrivate(text) !== text ||
  (!looksLikeName(text) &&
    (((LABEL.test(key) || LABEL.test(text)) && !(ADVICE.test(key) && !/[:：]/.test(key))) ||
      FACILITY.test(text) ||
      ADDRESS.test(key) ||
      AGE.test(key)));

const NAME = /^[가-힣]{2,4}$/;
const NAME_AFTER_LABEL =
  /(?:환자|한자|피보험자)?(?:정보|성명|명|이름)[:：]?([가-힣]{2,4}?)(?=$|님|귀하|[^가-힣])/;
/** 이름 자리에 올 수 있지만 사람 이름이 아닌 말 */
const NOT_NAME =
  /^(성명|성별|나이|연령|환자|정보|생년|남자|여자|주민|전화|약국|병원|조제|처방|명칭)/;

/** 이름표 옆에서 찾은 사람 이름. 아래쪽에 다시 적힌 이름도 가리려고 모은다. */
function findNames(lines: Line[], lineHeight: number): string[] {
  return lines.flatMap((line) => {
    if (!/환자|한자명|성명|이름|피보험자/.test(line.key)) return [];
    const written = NAME_AFTER_LABEL.exec(line.key)?.[1];
    const beside = lines
      .filter((other) => sameLevel(line, other, lineHeight) && other.left > line.left)
      .sort((a, b) => a.left - b.left)[0]?.key;
    return [written, beside].filter(
      (name): name is string => name !== undefined && NAME.test(name) && !NOT_NAME.test(name),
    );
  });
}

/** 두 글자 이름은 약 이름 속의 글자와 우연히 같을 수 있다. */
const mentions = ({ key, text }: Line, name: string) =>
  key.includes(name) && (name.length > 2 || !looksLikeName(text));

const sameLevel = (a: Line, b: Line, lineHeight: number) =>
  a !== b && Math.abs(level(a) - level(b)) < lineHeight * 0.9;

function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

// ───────────── 자리 찾기 ─────────────

type Zone = { left: number; right: number; top: number; bottom: number };

/** 맨 위에 있는 표 제목 줄 ("약품명 | 복약안내 | 주의사항") */
function findHeading(lines: Line[], lineHeight: number): Line[] | null {
  for (const line of lines) {
    if (TITLE.test(line.key)) continue;
    const row = [line, ...lines.filter((other) => sameLevel(line, other, lineHeight))].filter(
      ({ key }) => !TITLE.test(key) && OTHER_HEADINGS.some((word) => word.test(key)),
    );
    const words = OTHER_HEADINGS.filter((word) => row.some(({ key }) => word.test(key)));
    if (row.includes(line) && (NAME_HEADING.test(line.key) || words.length >= 2)) return row;
  }
  return null;
}

/**
 * 약봉투 옆의 영수증 칸. 위쪽은 환자, 금액, 약국이고 아래쪽에 약 이름과 횟수가 한 번 더 적힌다.
 * 돌려주는 자리는 가려야 하는 위쪽이다. 영수증이 있는 것은 보이는데 그 안을 거의 읽지 못했으면
 * 어디까지 가려야 하는지 알 수 없어 'unreadable'이다.
 */
function findReceiptTop(
  lines: Line[],
  page: OcrPage,
  lineHeight: number,
): Zone | 'unreadable' | null {
  const find = (isWord: (line: Line) => boolean) => {
    const words = lines.filter(
      (line) =>
        isWord(line) && !/조제약/.test(line.key) && line.right - line.left < page.width * 0.45,
    );
    const middleX = median(words.map((line) => (line.left + line.right) / 2));
    const near = words.filter(
      (line) => Math.abs((line.left + line.right) / 2 - middleX) < page.width * 0.25,
    );
    return { words, middleX, near };
  };
  let { words, middleX, near } = find(({ key }) => RECEIPT.test(key));
  if (near.length < 3) {
    if (words.some(({ key }) => TITLE.test(key))) return 'unreadable';
    ({ words, middleX, near } = find(isReceipt));
    if (near.length < 3) return null;
  }

  const edge = lineHeight / 2;
  let left = 0;
  let right = page.width;
  const start = Math.min(...near.map((line) => line.left));
  const end = Math.max(...near.map((line) => line.right));
  if (middleX > page.width / 2) left = Math.max(0, start - edge);
  else {
    // 왼쪽 칸이면 약 표가 시작하는 곳까지다.
    const table = lines.filter(
      (line) => line.left > end && (NAME_HEADING.test(line.key) || looksLikeName(line.text)),
    );
    right = Math.min(page.width / 2, ...table.map((line) => line.left - edge));
  }

  const inside = lines.filter((line) => line.left >= left - edge && line.right <= right + edge);
  // 아래쪽 목록이 시작하는 곳까지 모두 가린다. 못 읽은 상호나 이름이 그 사이에 있을 수 있다.
  const middleLabel = near[Math.floor(near.length / 2)]!;
  const labels = inside.filter((line) => isReceipt(line) || isPrivate(line));
  const lastLabel = Math.max(...labels.map((line) => line.bottom));
  const list =
    inside.find(
      ({ text, key, top }) => top > middleLabel.top && (looksLikeName(text) || AMOUNTS.test(key)),
    ) ?? inside.find(({ text, top }) => top > lastLabel && FEW_DIGITS.test(text));
  const bottom = list ? list.top - lineHeight / 4 : page.height * 1.5;
  return { left, right, top: 0, bottom };
}

/**
 * AI에 보낼 부분을 정한다. 약 표의 제목부터 아래만 남기고, 그 안에서도 영수증 칸의 위쪽과
 * 이름, 번호, 병원, 약국이 적힌 줄을 가린다. 표 제목도 약 이름도 읽히지 않으면 어디에 개인정보가
 * 있는지 알 수 없으므로 null이고 아무것도 보내지 않는다.
 * 종이마다 모양이 달라 모두 가려진다고 보장하지는 못한다.
 */
export function safeArea(page: OcrPage): SafeArea | null {
  const tilt = measureTilt(page);
  const lines = flatLines(page, tilt);
  if (lines.length < 4 || isSideways(page)) return null;
  const lineHeight = median(lines.map((line) => line.bottom - line.top));

  const heading = findHeading(lines, lineHeight);
  const names = lines.filter((line) => looksLikeName(line.text) && !isPrivate(line));
  if (!heading && names.length === 0) return null;

  const headingTop = heading ? Math.min(...heading.map((line) => line.top)) : Infinity;
  // 제목을 못 읽고 그 아래의 다른 제목을 잡았으면 약이 제목보다 위에 있다. 한 줄뿐이면 잘못 본 것일 수 있다.
  const above = names.filter((line) => line.top < headingTop);
  const nameTop = !heading || above.length > 1 ? (above[0]?.top ?? Infinity) : Infinity;
  const start = Math.min(headingTop, nameTop);
  let top = start - lineHeight * (headingTop <= nameTop ? 0.5 : 3);
  // 표 제목이 있으면 그 위의 어떤 줄도 걸치지 않게 하고, 없으면 개인정보가 적힌 줄까지만 피한다.
  const wall = Math.max(
    ...lines
      .filter((line) => level(line) < start && (headingTop <= nameTop || isPrivate(line)))
      .map((line) => line.bottom),
    -Infinity,
  );
  if (wall > top) top = Math.min((wall + start) / 2, start);

  // 처방전은 약 표 아래에 약국과 조제한 사람이 적힌다. 약이 이어지면 표가 끝난 것이 아니다.
  const end = lines.find(
    (line) =>
      TABLE_END.test(line.key) &&
      names.some((name) => name.top >= start && name.top < line.top) &&
      names.filter((name) => name.top > line.bottom).length < 2,
  );
  const lastName = names.findLast((name) => end && name.top < end.top);
  // 원근을 펴면 아래쪽 끝이 사진 높이와 달라지므로 넉넉히 둔다. 사진 밖은 어차피 그려지지 않는다.
  const bottom = end ? ((lastName?.bottom ?? start) + end.top) / 2 : page.height * 1.5;

  const receipt = findReceiptTop(lines, page, lineHeight);
  if (receipt === 'unreadable') return null;
  const people = findNames(lines, lineHeight);
  const visible = lines.filter((line) => line.bottom > top && line.top < bottom);
  const hidden = new Set(
    visible.filter((line) => isPrivate(line) || people.some((name) => mentions(line, name))),
  );
  const inReceipt = (line: Line) =>
    receipt !== null &&
    (line.left + line.right) / 2 > receipt.left &&
    (line.left + line.right) / 2 < receipt.right;
  for (const line of [...hidden]) {
    // "성명"만 따로 읽혔거나 "… 복약상담"으로 끝나면 값은 오른쪽에 있다.
    const end = line.key.slice(-6);
    if (!LABEL.test(line.key.length > 10 ? end : line.key)) continue;
    for (const other of visible) {
      // 영수증 칸과 약 표는 서로 다른 글이다.
      if (other.left <= line.left || inReceipt(other) !== inReceipt(line)) continue;
      if (!sameLevel(line, other, lineHeight)) continue;
      if (other.key.length <= 15 && !looksLikeName(other.text)) hidden.add(other);
    }
  }

  const quad = ({ left, right, top, bottom }: Zone): Quad => {
    const at = (x: number, flat: number): Point => ({ x, y: tilt.restore(x, flat) });
    return [at(left, top), at(right, top), at(right, bottom), at(left, bottom)];
  };
  const margin = lineHeight / 3;
  // 종이가 휘면 제목 줄이 표보다 더 기울어, 제목 바로 위의 줄이 걸쳐 남는다.
  const aboveHeading = page.lines
    .filter((line) =>
      heading?.some(({ text, left }) => text === line.text.trim() && left === line.box.x),
    )
    .map(({ box, slope }): Quad => {
      const end = box.x + box.width * 1.5;
      const edge = (x: number) =>
        box.y + (slope ?? 0) * (x - box.x - box.width / 2) - box.height * 0.1;
      const far = lineHeight * 3;
      return [
        { x: box.x, y: edge(box.x) - far },
        { x: end, y: edge(end) - far },
        { x: end, y: edge(end) },
        { x: box.x, y: edge(box.x) },
      ];
    });
  return {
    keep: quad({ left: 0, right: page.width, top, bottom }),
    hide: [
      ...aboveHeading,
      ...(receipt && receipt.bottom > top ? [quad({ ...receipt, top: top - lineHeight })] : []),
      ...[...hidden].map((line) =>
        quad({
          left: line.left - margin,
          right: line.right + margin,
          top: line.top - margin,
          bottom: line.bottom + margin,
        }),
      ),
    ],
    usage: commonUsage(lines.filter((line) => line.bottom <= top)),
    texts: visible
      .filter((line) => !hidden.has(line) && !(inReceipt(line) && line.top < receipt!.bottom))
      .map((line) => line.text),
  };
}

/** 봉투 위쪽의 공통 용법("1일 3회 3일분"). 그 자리는 가려지므로 정해진 모양의 글자만 뽑는다. */
function commonUsage(lines: Line[]): string {
  const text = lines.map((line) => line.text).join('\n');
  const only = (pattern: RegExp) => {
    const found = [...new Set(text.match(pattern)?.map((part) => part.replace(/\s+/g, '')))];
    // 여러 개 중에서 고르게 인쇄된 칸이면 어느 것인지 알 수 없다.
    return found.length === 1 ? found : [];
  };
  return [
    ...only(/1\s*일\s*[1-9]\s*회/g),
    ...only(/(?<!\d)[1-9]\d?\s*일\s*분/g),
    ...only(/식\s*[후전]\s*\d{1,2}\s*분/g),
  ].join(' ');
}

/** 보험 코드(9자리)는 0으로 시작해도 전화번호로 보지 않는다. */
export function maskPrivate(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[이메일]')
    .replace(/(^|\D)\d{6}\s*[-–—~]?\s*[1-8*][\d*]{6}(?!\d)/g, '$1[주민번호]')
    .replace(/(^|\D)0(?:2|\d{2})[-–.)\s]{0,2}\d{3,4}[-–.\s]?\d{4}(?!\d)/g, '$1[전화번호]');
}

// 약봉투에서 읽은 줄들로 약 이름, 성분명, 조제일, 복용 일수를 찾는다.
// 실제 약봉투로 시험하기 전에 추측으로 만든 규칙이다. 애매하면 채우지 않고 사용자가 적게 한다.
import { isValidDate } from '@/features/records/model/format';
import type { ReadLine } from '@/features/records/scan/readLine';

import type { Draft, MedicineDraft } from './course';
import { durNames } from './dur';

export type BagReading = {
  /** 얼마나 확실하게 읽었는지. 0부터 1까지 */
  score: number;
  draft: Draft;
};

/**
 * 임시 값. 실제 약봉투로 시험한 뒤 정한다.
 * 깨끗한 가상 약봉투를 ML Kit가 모두 맞게 읽었을 때도 약 이름의 점수가 0.79였다.
 */
export const PASS_SCORE = 0.6;

export const READ_NOTE =
  '사진에서 읽은 내용이에요. 잘못 읽었거나 빠진 약이 없는지 약봉투와 꼭 비교해 주세요.';

type Row = { text: string; lines: ReadLine[] };

/** 표의 칸이 따로 읽히므로, 높이가 비슷한 줄을 왼쪽부터 이어 한 행으로 만든다. */
export function toRows(lines: ReadLine[]): Row[] {
  const middle = ({ frame }: ReadLine) => frame.y + frame.height / 2;
  const rows: ReadLine[][] = [];
  for (const line of [...lines].sort((a, b) => middle(a) - middle(b))) {
    const row = rows.at(-1);
    const first = row?.[0];
    const near =
      first &&
      Math.abs(middle(line) - middle(first)) <
        Math.min(first.frame.height, line.frame.height) / 2;
    if (near) row!.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => {
    const sorted = row.sort((a, b) => a.frame.x - b.frame.x);
    return { text: sorted.map(({ text }) => text).join(' '), lines: sorted };
  });
}

const DATE = /(\d{4}|\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/;
/** "조제일" 뒤에 적힌 날짜만 쓴다. 생년월일이나 처방일을 조제일로 잘못 넣지 않는다. */
function dateIn(text: string): string | null {
  const after = /조\s*제\s*(?:일|년\s*월\s*일)(.*)/.exec(text)?.[1];
  const [, year = '', month = '', day = ''] = DATE.exec(after ?? '') ?? [];
  const date = `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isValidDate(date) ? date : null;
}

/** "5일분", "5일치", "5일간". "1일 3회"는 복용 일수가 아니다. */
const daysIn = (text: string) => /(\d{1,3})\s*일\s*(?:분|치|간)/.exec(text)?.[1] ?? null;
/** 표의 마지막 칸이 일수일 때: 한 번에 먹는 양, 하루 횟수, 일수 */
const daysInTable = (text: string) =>
  /(?:^|\s)\d+(?:\.\d+)?\s+\d{1,2}\s+(\d{1,3})\s*$/.exec(text)?.[1] ?? null;

const PRODUCT =
  /[가-힣A-Za-z][가-힣A-Za-z0-9·-]*?(?:정|캡슐|시럽|현탁액|내복액|과립|산|액|연고|크림|점안액|패치)(?=[\d\s(),./]|$)(?:\s*\d[\d.,/]*\s*(?:mg|㎎|mcg|㎍|g|ml|㎖|밀리그[램람]|마이크로그[램람]|그[램람]|밀리리터)(?![A-Za-z]))?/i;
/** 약이 아닌데 이름 모양이 비슷한 말과, 가져오지 않는 개인정보가 있는 행 */
const NOT_MEDICINE =
  /금액|총액|잔액|부담|예정|일정|계산|수정|환자|성명|생년월일|의사|약사|병원|의원|약국|전화|주소/;

function medicineIn(text: string): MedicineDraft | null {
  if (NOT_MEDICINE.test(text)) return null;
  let name = PRODUCT.exec(text)?.[0];
  // "타이레놀 500mg"처럼 제형이 없으면 자료에 있는 이름만 약으로 본다.
  if (!name) {
    name = text.split(/[\s(]/).find((word) => /[가-힣]{2}/.test(word) && durNames(word).length > 0);
  }
  if (!name) return null;
  const rest = text.slice(text.indexOf(name) + name.length);
  const ingredient = /^\s*[([]\s*([가-힣A-Za-z][가-힣A-Za-z\s,·-]*)[)\]]/.exec(rest)?.[1] ?? '';
  return { name: name.trim().slice(0, 60), ingredient: ingredient.trim(), days: '' };
}

export function parseBag(lines: ReadLine[]): BagReading {
  const rows = toRows(lines);
  const used: ReadLine[] = [];
  let dispensedOn = '';
  const medicines: MedicineDraft[] = [];
  const hasDaysColumn = rows.some(({ text }) => /일\s*수/.test(text));
  // 약마다 적히지 않고 봉투에 한 번만 적힌 일수
  const common = new Set<string>();

  for (const { text, lines: parts } of rows) {
    const date = dateIn(text);
    if (date && !dispensedOn) {
      dispensedOn = date;
      used.push(...parts);
    }
    const medicine = medicineIn(text);
    if (medicine) {
      const days = daysIn(text) ?? (hasDaysColumn ? daysInTable(text) : null);
      medicines.push({ ...medicine, days: days ?? '' });
      // 표에서 쓰지 않는 칸(한 번에 먹는 양, 횟수)의 점수는 세지 않는다.
      used.push(...parts.filter((part, i) => i === parts.length - 1 || !/^[\d.\s]+$/.test(part.text)));
    } else {
      const days = daysIn(text);
      if (days) common.add(days);
    }
  }
  const [only] = common;
  if (only && common.size === 1) {
    for (const medicine of medicines) medicine.days ||= only;
  }
  return {
    // 쓴 줄 가운데 가장 자신 없는 줄의 점수. 약을 하나도 못 찾았거나 점수가 없으면 0
    score: medicines.length === 0 ? 0 : Math.min(...used.map(({ score }) => score ?? 0)),
    draft: { dispensedOn, medicines },
  };
}

// 글자 인식 결과를 처방전의 행으로 묶고, 약이 적힌 행을 배치와 모양으로 고른다.
import type { OcrLine, OcrPage, Row } from './types';

const middle = (line: OcrLine) => line.box.y + line.box.height / 2;

/** 표의 칸은 따로 읽히는 일이 많다. 높이가 겹치는 줄을 한 행으로 합친다. */
export function groupRows(page: OcrPage): Row[] {
  const groups: OcrLine[][] = [];
  const lines = page.lines.filter((line) => line.text.trim() !== '');
  for (const line of [...lines].sort((a, b) => middle(a) - middle(b))) {
    const last = groups.at(-1);
    if (last && sameRow(last, line)) last.push(line);
    else groups.push([line]);
  }
  let inTable = false;
  return groups.map((group, id) => {
    const text = group
      .sort((a, b) => a.box.x - b.box.x)
      .map((line) => line.text.trim())
      .join(' ')
      .replace(/\s+/g, ' ');
    if (HEADING.test(text)) inTable = true;
    else if (TABLE_END.test(text)) inTable = false;
    const known = group.map((line) => line.confidence).filter((c) => c !== null);
    return {
      id,
      text,
      confidence: known.length > 0 ? Math.min(...known) : null,
      looksLikeMedicine: looksLikeMedicine(text) || (inTable && hasAmounts(text)),
    };
  });
}

function sameRow(group: OcrLine[], line: OcrLine): boolean {
  const center = group.reduce((sum, item) => sum + middle(item), 0) / group.length;
  const height = Math.min(line.box.height, ...group.map((item) => item.box.height));
  if (Math.abs(middle(line) - center) > height / 2) return false;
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

const PRIVATE_LABEL =
  /(환자|성\s*명|주민|전화|휴대폰|팩스|FAX|e-?mail|이메일|주\s*소|면허|의사|약사|의료기관|요양기관|질병|교부|발급|서명|날인|보험|증\s*번호)/i;

/** 서버 함수가 받는 한도 */
const MAX_ROWS = 150;
const MAX_TEXT = 300;

/**
 * AI에 보낼 행. 이름, 주민번호, 병원처럼 약을 찾는 데 필요 없는 행은 빼고, 남은 행의 번호는 가린다.
 * 처방전마다 모양이 달라 모두 걸러진다고 보장하지는 못한다.
 */
export function rowsToSend(rows: Row[]): Pick<Row, 'id' | 'text'>[] {
  return rows
    .filter((row) => row.looksLikeMedicine || !PRIVATE_LABEL.test(row.text))
    .slice(0, MAX_ROWS)
    .map(({ id, text }) => ({ id, text: maskPrivate(text).slice(0, MAX_TEXT) }));
}

export function maskPrivate(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[이메일]')
    .replace(/(^|\D)\d{6}\s*[-–—~]?\s*[1-8*][\d*]{6}(?!\d)/g, '$1[주민번호]')
    .replace(/(^|\D)0\d{1,2}[-–.)\s]{0,2}\d{3,4}[-–.\s]?\d{4}(?!\d)/g, '$1[전화번호]');
}

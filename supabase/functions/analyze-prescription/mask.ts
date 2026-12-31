// LLM에 보내기 전에 개인정보로 보이는 글자를 가린다. (앱에서도 가리지만 한 번 더)
// 9자리 약 코드는 0으로 시작하기도 하므로, 구분 기호 없는 9자리 숫자는 가리지 않는다.
const MASK = "[가림]";

const PATTERNS = [
  /[\w.+-]+\s?@\s?[\w-]+(?:\s?\.\s?[a-z][\w-]*)+/gi, // 이메일
  // 주민등록번호. 뒷자리가 O, l로 잘못 읽혔거나 800101-1******처럼 가려진 것도 포함한다.
  /(?<!\d)\d{6}\s*[-–—−ㅡ~._]\s*[\dOolI](?:\s?[\dOolI*xX●○]){6}(?!\d)/g,
  /(?<!\d)\d{6}\s*[-–—−ㅡ~_]\s*[1-8][*xX●○]*(?!\s?\d)/g,
  /(?<!\d)\d{6}\s*\d{7}(?!\d)/g,
  // 전화번호: 02-123-4567, (02)123-4567, +82 10-1234-5678
  /(?<![\d.])\(?(?:\+82[-.\s]?0?|0)[1-9]\d?(?:\)|\s?[-–—−.\s])\s?\d{3,4}\s?[-–—−.\s]\s?\d{4}(?!\d)/g,
  /(?<![\d.])0[1-9]\d{8,9}(?!\d)/g, // 01012345678
  /(?<!\d)1[568]\d{2}\s?[-–—−]\s?\d{4}(?!\d)/g, // 1588-1234
  /(?<=(?:전화|연락처|휴대폰|팩스|tel|fax)\D{0,6})\d{3,4}\s?[-–—−.\s]?\s?\d{4}(?!\d)/gi, // 지역번호 없음
];

/** 전각 숫자를 보통 숫자로 바꿔 두어 가리기와 숫자 비교에서 빠지지 않게 한다. */
const toHalfWidth = (text: string) =>
  text.replace(/[０-９－＠．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

export function maskPersonalInfo(text: string): string {
  return PATTERNS.reduce((masked, pattern) => masked.replace(pattern, MASK), toHalfWidth(text));
}

// 읽은 줄에서 "이름 + 숫자 + 단위" 모양을 찾는다. 틀린 글자를 고치거나 짐작하지 않는다.
export type Ingredient = { name: string; amount: string };

const LABEL = /^.*?(?:유효\s*성분|주\s*성분|성분명|성분)\s*[:：]?\s*/;
const PATTERN =
  /([가-힣A-Za-z][가-힣A-Za-z\s·-]*?)\s*[:：(]?\s*(\d[\d,.]*)\s*(mg|㎎|mcg|[μµ]g|㎍|밀리그[램람]|마이크로그[램람]|g|그[램람]|IU|단위)(?![A-Za-z])/gi;

export function findIngredients(lines: string[]): Ingredient[] {
  return lines.flatMap((line) =>
    [...line.replace(LABEL, '').matchAll(PATTERN)].map(([, name = '', number = '', unit = '']) => ({
      name: name.trim(),
      amount: `${number}${unit}`,
    })),
  );
}

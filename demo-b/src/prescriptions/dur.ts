// 식약처 DUR 고시(병용금기, 효능군중복)에서 약을 찾는다. 자료는 demo-b/dur/build.mjs로 만든 dur.json이다.
// 출처: 한국의약품안전관리원, 공공데이터포털 (공공누리 제1유형)
// 브라우저 안 서버도 함께 쓰므로 별칭(@/, @b/)으로 다른 파일을 가져오지 않는다.
import data from './dur.json';

export const DUR_DATE = data.date;

const PARTS = data.parts.split('|');
const REASONS = data.reasons.split('|');
const partName = (id: string) => PARTS[parseInt(id, 36)] ?? id;

/** "성분 묶음|성분 묶음" → 고시된 이유 */
const pairs = new Map<string, string>();
for (const row of data.pairs.split('|')) {
  const [a = '', b = '', reason = ''] = row.split(',');
  const text = REASONS[parseInt(reason, 36)] ?? '';
  pairs.set(`${a}|${b}`, text);
  pairs.set(`${b}|${a}`, text);
}

/** 어르신이 읽기 쉬운 효능군 이름 */
const LABELS: Record<string, string> = {
  당뇨병용제: '당뇨약',
  호흡기관용약: '기침, 가래, 콧물 같은 증상에 쓰는 약',
  해열진통소염제: '열을 내리고 통증을 줄이는 약',
  지질저하제: '콜레스테롤이나 중성지방을 낮추는 약',
  혈압강하작용의약품: '혈압약',
  '마약류 아편유사제': '마약성 진통제',
  정신신경용제: '마음이나 신경에 쓰는 약',
  소화성궤양용제: '위산을 줄이는 위장약',
  최면진정제: '잠을 돕는 약',
};
const groups = data.groups.split('|').map((row) => {
  const [label = '', ids = ''] = row.split(':');
  return { label: LABELS[label] ?? label, ids: new Set(ids.split(',')) };
});

const FORM =
  /(서방정|장용정|츄어블정|구강붕해정|연질캡슐|캡슐|정|시럽|현탁액|주사액|주사|주|액|산)$/;
/** 제품 이름 → 성분 묶음. "정", "캡슐"을 뺀 이름으로도 찾되, 여러 약을 가리키면 쓰지 않는다. */
const products = new Map<string, string>();
const short = new Map<string, string | null>();
for (const row of data.products.split('|')) {
  const [brand = '', unit = ''] = row.split(':');
  products.set(brand, unit);
  const name = brand.replace(FORM, '');
  if (name === brand || name.length < 2) continue;
  short.set(name, short.has(name) && short.get(name) !== unit ? null : unit);
}

/** 한글 성분 이름 → 번호들. 긴 이름부터 찾아 "덱시부프로펜"을 "이부프로펜"으로 읽지 않는다. */
const words = new Map<string, string[]>();
const addWord = (name: string, id: string) => {
  if (/^[가-힣]{3,}$/.test(name)) words.set(name, [...(words.get(name) ?? []), id]);
};
PARTS.forEach((name, i) => addWord(name, i.toString(36)));
for (const row of data.words.split('|')) {
  const [name = '', id = ''] = row.split(':');
  addWord(name, id);
}
const byLength = [...words.keys()].sort((a, b) => b.length - a.length);

type Found = { units: string[]; parts: string[] };
const cache = new Map<string, Found>();

function find(name: string): Found {
  const text = name.replace(/\s/g, '');
  const known = cache.get(text);
  if (known) return known;
  const brand = text.replace(/[\d([].*/, '');
  const unit = products.get(brand) ?? short.get(brand) ?? short.get(brand.replace(FORM, ''));
  let found: Found;
  if (unit) {
    found = { units: unit.split('/'), parts: [...new Set(unit.split(/[/+]/))] };
  } else {
    let rest = text;
    const ids: string[] = [];
    for (const word of byLength) {
      if (!rest.includes(word)) continue;
      ids.push(...words.get(word)!);
      rest = rest.replaceAll(word, ' ');
    }
    // 여러 성분을 적었으면 복합제로도, 성분 하나씩으로도 찾는다.
    found = {
      units: [...new Set([[...ids].sort().join('+'), ...ids])].filter(Boolean),
      parts: ids,
    };
  }
  cache.set(text, found);
  return found;
}

const nameOf = (unit: string) => [...new Set(unit.split('+').map(partName))].join('·');

/** 약 이름에서 찾은 성분들의 이름 */
export const durNames = (name: string) => [...new Set(find(name).parts.map(partName))];

/** 두 약이 병용금기인지 */
export function contraindicated(
  a: string,
  b: string,
): { names: [string, string]; reason: string } | null {
  for (const x of find(a).units) {
    for (const y of find(b).units) {
      const reason = pairs.get(`${x}|${y}`);
      if (reason) return { names: [nameOf(x), nameOf(y)], reason };
    }
  }
  return null;
}

/** 두 약이 함께 들어 있는 효능군 */
export function sharedGroups(a: string, b: string): { label: string; names: [string, string] }[] {
  return groups.flatMap(({ label, ids }) => {
    const x = find(a).parts.find((id) => ids.has(id));
    const y = find(b).parts.find((id) => ids.has(id));
    return x && y ? [{ label, names: [partName(x), partName(y)] as [string, string] }] : [];
  });
}

/** 적은 글자로 시작하는 제품과 성분 이름 */
export const searchNames = (text: string) => {
  const word = text.replace(/\s/g, '');
  return [
    ...byLength.filter((name) => name.startsWith(word)),
    ...[...products.keys()].filter((name) => name.startsWith(word)),
  ].slice(0, 6);
};

// 식약처 DUR 고시 파일 두 개를 앱에서 쓰는 작은 표로 줄인다.
// 1. 공공데이터포털에서 CSV를 받는다 (무료, 키 없음, 공공누리 제1유형: 출처표시).
//    병용금기약물 https://www.data.go.kr/data/15089525/fileData.do
//    효능군중복주의약물 https://www.data.go.kr/data/15089542/fileData.do
// 2. node demo-b/dur/build.mjs <병용금기.csv> <효능군중복.csv> <자료 날짜 YYYY-MM-DD>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , pairFile, groupFile, date] = process.argv;
if (!pairFile || !groupFile || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
  process.stderr.write(
    '사용법: node demo-b/dur/build.mjs <병용금기.csv> <효능군중복.csv> <YYYY-MM-DD>\n',
  );
  process.exit(1);
}

/** 따옴표 안의 쉼표와 줄바꿈까지 읽는 CSV */
function* rowsOf(file) {
  const text = new TextDecoder('euc-kr').decode(readFileSync(file));
  let head = null;
  let row = [];
  let at = 0;
  while (at < text.length) {
    let value;
    if (text[at] === '"') {
      let end = at + 1;
      while (end < text.length && (text[end] !== '"' || text[end + 1] === '"')) {
        end += text[end] === '"' ? 2 : 1;
      }
      value = text.slice(at + 1, end).replaceAll('""', '"');
      at = end + 1;
    } else {
      let end = at;
      while (end < text.length && !',\r\n'.includes(text[end])) end += 1;
      value = text.slice(at, end);
      at = end;
    }
    row.push(value.trim());
    if (text[at] === ',') {
      at += 1;
      continue;
    }
    while (text[at] === '\r' || text[at] === '\n') at += 1;
    if (head) yield Object.fromEntries(head.map((name, i) => [name, row[i] ?? '']));
    else head = row;
    row = [];
  }
}

const SALTS =
  /\b(hydrochloride|hcl|sodium|potassium|calcium|magnesium|citrate|besylate|bisulfate|maleate|mesylate|camsylate|tartrate|fumarate|succinate|sulfate|phosphate|acetate|nitrate|hydrobromide|tromethamine|arginine|lysine|hydrate|monohydrate|dihydrate|trihydrate|sesquihydrate|hemihydrate|anhydrous|micronized|medoxomil|malate|adipate|diluted)\b|\d[\d.]*\s*mg\b/g;
/** 영어 성분명에서 염과 가공 방법을 뺀 이름들. 복합제는 여러 개 */
const partsOf = (name) =>
  name
    .toLowerCase()
    // 괄호 안의 +와 /는 나누지 않는다.
    .split(/(?:[+/]|,\s*(?=[a-z]))(?![^(]*\))/)
    .map((part) => {
      const base = /\(as ([^()+/]*)\)/.exec(part)?.[1] ?? part.replace(/\(.*/, '');
      const short = base.replace(SALTS, '').replace(/\s+/g, ' ').trim();
      return (short || base.trim()).replace(/^esomeprazol$/, 'esomeprazole');
    })
    .filter(Boolean);

const KO_SALTS =
  /(염산염|나트륨|칼륨|칼슘|마그네슘|황산수소염|황산염|베실산염|말레산염|시트르산염|메실산염|타르타르산염|푸마르산염|숙신산염|인산염|브롬화수소산염|트로메타민염?|아르기닌|리신|메독소밀|캄실산염|일수화물|이수화물|삼수화물|수화물|고체분산체|제피과립|장용과립|미분화)$/;
function koreanOf(word) {
  let name = word
    .replace(/\s/g, '')
    .replace(/^희석[된한]/, '')
    .replace(/용액$/, '');
  while (KO_SALTS.test(name) && name.replace(KO_SALTS, '').length >= 2) {
    name = name.replace(KO_SALTS, '');
  }
  return name;
}
/** "글루코바이정100밀리그람(아카보즈)_(0.1g/1정)" → 이름 "글루코바이정", 성분 "아카보즈" */
function productOf(text) {
  const [full] = text.split('_(');
  return {
    brand: full
      .replace(/[([].*/, '')
      .replace(/\d.*/, '')
      .replace(/\s/g, ''),
    word: /\(([가-힣\s-]+)\)/.exec(full)?.[1] ?? null,
  };
}

/** 고시 파일의 제품 이름에 한글 성분명이 없는 흔한 약 */
const COMMON = {
  로사르탄: 'losartan',
  아세트아미노펜: 'acetaminophen',
  졸피뎀: 'zolpidem',
  나프록센: 'naproxen',
  세레콕시브: 'celecoxib',
  암로디핀: 'amlodipine',
  아스피린: 'aspirin',
  와파린: 'warfarin',
  메트포르민: 'metformin',
  록소프로펜: 'loxoprofen',
  에소메프라졸: 'esomeprazole',
  칸데사르탄: 'candesartan cilexetil',
  아질사르탄: 'azilsartan',
  에제티미브: 'ezetimibe',
  페노피브르산: 'fenofibric acid',
  케토프로펜: 'ketoprofen',
  인도메타신: 'indometacin',
  이미프라민: 'imipramine',
  프라미펙솔: 'pramipexole',
  덱스트로메토르판: 'dextromethorphan',
  덱스클로르페니라민: 'dexchlorpheniramine',
  에르고타민: 'ergotamine',
  카페인: 'caffeine',
  레보도파: 'levodopa',
  이소니아지드: 'isoniazid',
  피모짓: 'pimozide',
  레보노르게스트렐: 'levonorgestrel',
  드로스피레논: 'drospirenone',
  에티닐에스트라디올: 'ethinyl estradiol',
  니르마트렐비르: 'nirmatrelvir',
};

const products = new Map(); // 제품 이름 → 성분 묶음들
const words = new Map(); // 영어 성분 → 한글 이름별 횟수
function learn(text, parts) {
  const { brand, word } = productOf(text);
  if (brand.length >= 2) {
    const known = products.get(brand) ?? new Set();
    products.set(brand, known.add([...parts].sort().join('+')));
  }
  if (word && !/미분화|주사용|수출/.test(word) && parts.length === 1) {
    const count = words.get(parts[0]) ?? new Map();
    const name = koreanOf(word);
    if (name.length >= 2) words.set(parts[0], count.set(name, (count.get(name) ?? 0) + 1));
  }
}

const pairs = new Map(); // "묶음|묶음" → 이유별 횟수
let rows = 0;
for (const row of rowsOf(pairFile)) {
  rows += 1;
  const [a, b] = [partsOf(row['성분명A']), partsOf(row['성분명B'])];
  learn(row['제품명A'], a);
  learn(row['제품명B'], b);
  const key = [a, b]
    .map((parts) => [...parts].sort().join('+'))
    .sort()
    .join('|');
  const reason = [row['금기사유'], row['비고']].filter(Boolean).join(' / ').replace(/\s+/g, ' ');
  const count = pairs.get(key) ?? new Map();
  pairs.set(key, count.set(reason, (count.get(reason) ?? 0) + 1));
}
const groups = new Map(); // 점검코드 앞 네 자리 → { 효능군, 성분 }
const seen = new Map(); // 효능군 파일은 복합제를 성분마다 한 줄로 적는다.
for (const row of rowsOf(groupFile)) {
  rows += 1;
  const parts = partsOf(row['일반명']);
  const key = row['효능군중복점검코드'].slice(0, 4);
  const group = groups.get(key) ?? { label: row['효능군'], parts: new Set() };
  parts.forEach((part) => group.parts.add(part));
  groups.set(key, group);
  seen.set(row['품목명'], [...new Set([...(seen.get(row['품목명']) ?? []), ...parts])]);
}
for (const [text, parts] of seen) {
  if (!products.has(productOf(text).brand)) learn(text, parts);
}

const top = (count) => [...count].sort((a, b) => b[1] - a[1])[0][0];
const korean = new Map([...words].map(([part, count]) => [part, top(count)]));
for (const [name, part] of Object.entries(COMMON)) korean.set(part, name);
const used = new Set([
  ...[...pairs.keys()].flatMap((key) => key.split(/[|+]/)),
  ...[...groups.values()].flatMap((group) => [...group.parts]),
]);
const ids = [...used].sort();
const id = new Map(ids.map((part, i) => [part, i.toString(36)]));
const code = (unit) =>
  unit
    .split('+')
    .map((part) => id.get(part))
    .sort()
    .join('+');
const reasons = [...new Set([...pairs.values()].map(top))];

const data = {
  date,
  // 성분: 한글 이름(없으면 영어 이름). 순서가 번호(36진수)다.
  parts: ids.map((part) => korean.get(part) ?? part).join('|'),
  // 고시에 나온 다른 한글 이름:번호
  words: [...words]
    .flatMap(([part, count]) => [...count.keys()].map((name) => [part, name]))
    .filter(([part, name]) => id.has(part) && korean.get(part) !== name)
    .map(([part, name]) => `${name}:${id.get(part)}`)
    .join('|'),
  // 병용금기: 묶음,묶음,이유 번호
  pairs: [...pairs]
    .map(([key, count]) => [...key.split('|').map(code), reasons.indexOf(top(count)).toString(36)])
    .map((row) => row.join(','))
    .join('|'),
  reasons: reasons.join('|'),
  // 효능군중복: 이름:성분들
  groups: [...groups.values()]
    .map((group) => `${group.label}:${[...group.parts].map((part) => id.get(part)).join(',')}`)
    .join('|'),
  // 제품 이름:묶음. 이름이 같은 제품의 묶음이 다르면 모두 적는다. 두 글자 이름은 회사 이름일 수 있어 뺀다.
  products: [...products]
    .filter(([brand, units]) => units.size === 1 || (brand.length >= 4 && units.size <= 3))
    .filter(([, units]) => [...units].every((unit) => unit.split('+').every((p) => id.has(p))))
    .map(([brand, units]) => `${brand}:${[...units].map(code).join('/')}`)
    .sort()
    .join('|'),
};
if (reasons.some((reason) => reason.includes('|'))) throw new Error('이유에 구분 기호가 있음');
const file = new URL('../../src/features/medicines/dur.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
process.stdout.write(
  `${rows}줄 → 성분 ${ids.length}(한글 ${ids.filter((p) => korean.has(p)).length}), 병용금기 ${pairs.size}, 효능군 ${groups.size}, 제품 ${data.products.split('|').length}, ${Math.round(JSON.stringify(data).length / 1024)}KB\n`,
);

// demo/index.html(데모B)을 읽어, 데모를 품은 테스트 화면 demo-test/index.html을 만든다.
// 실행: node demo-test/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const LT = '[[LT]]';

const source = read('../demo/index.html');
if (source.includes(LT)) throw new Error(`데모 안에 ${LT}가 이미 있어요. 다른 표시를 골라 주세요.`);
// 테스트가 적은 검색어를 밖으로 보내지 않도록, 품은 사본에서만 카카오맵 키를 비운다.
const demo = source.replace(/(<meta name="kakao-map-key" content=")[^"]*/, '$1');
if (!demo.includes('<meta name="kakao-map-key" content="">')) throw new Error('카카오맵 키 자리를 찾지 못했어요.');

const page = read('./template.html')
  .replace('/* tests.js */', () => read('./tests.js'))
  .replace('<!-- demo -->', () => demo.replaceAll('<', LT));
writeFileSync(new URL('./index.html', import.meta.url), page);

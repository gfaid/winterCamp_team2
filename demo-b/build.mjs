// 웹 데모B 만들기: npm run demo → demo/index.html. /demo 주소는 늘 최신 데모다. 자세한 내용은 README의 "웹 데모"를 본다.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDemo } from '../demo/bundle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const font = (name) => path.join(here, 'fonts', `${name}.woff2`);
const sound = (name) => ({ type: 'audio/mpeg', file: path.join(here, 'audio', `${name}.mp3`) });

// 다시 만들어도 index.html에 적어 둔 카카오맵 키가 남게 한다.
const output = path.join(here, '../demo/index.html');
const KEY = /(<meta name="kakao-map-key" content=")([^"]*)/;
const key = process.env.KAKAO_MAP_KEY ?? KEY.exec(readFileSync(output, 'utf8'))?.[2] ?? '';

await buildDemo({
  project: here,
  extension: path.join(here, 'server/index.js'),
  template: path.join(here, 'template.html'),
  fonts: {
    PretendardMedium: font('Pretendard-Medium'),
    PretendardBold: font('Pretendard-Bold'),
    PretendardExtraBold: font('Pretendard-ExtraBold'),
  },
  files: { past: sound('past-visit'), live: sound('live-visit') },
  output,
});
if (key) {
  if (!/^\w+$/.test(key)) throw new Error('카카오맵 키의 모양이 맞지 않아요.');
  writeFileSync(output, readFileSync(output, 'utf8').replace(KEY, `$1${key}`));
}

// 웹 데모B 만들기: npm run demo:b → demo-b/index.html. 자세한 내용은 README의 "웹 데모"를 본다.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDemo } from '../demo/bundle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const font = (name) => path.join(here, 'fonts', `${name}.woff2`);
const sound = (name) => ({ type: 'audio/mpeg', file: path.join(here, 'audio', `${name}.mp3`) });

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
  output: path.join(here, 'index.html'),
});

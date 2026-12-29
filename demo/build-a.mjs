// 웹 데모A 만들기: npm run demo:a → demo-a2.0/index.html. 자세한 내용은 README의 "웹 데모"를 본다.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDemo } from './bundle.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const font = (name) => path.join(here, 'fonts', `${name}.woff2`);

await buildDemo({
  project: path.dirname(here),
  env: { EXPO_OVERRIDE_METRO_CONFIG: path.join(here, 'metro.config.js') },
  template: path.join(here, 'template.html'),
  fonts: {
    Jua: font('Jua'),
    NanumGothic: font('NanumGothic'),
    NanumGothicBold: font('NanumGothicBold'),
  },
  output: path.join(here, '../demo-a2.0/index.html'),
});

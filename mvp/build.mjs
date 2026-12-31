// MVP 묶기: npm run mvp:build → mvp/dist. 이 폴더와 Node 22만 있으면 어디서든 켤 수 있다.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const dist = path.join(here, 'dist');
const web = path.join(dist, 'web');
/** 앱에 적어 두는 임시 주소. 묶은 뒤 "지금 연 주소"로 바꿔, 어느 주소에서 켜도 그 서버를 쓰게 한다. */
const PLACE = 'https://caremate-mvp.invalid';

/** 화면 (Expo 웹 빌드) */
function buildWeb() {
  const out = mkdtempSync(path.join(tmpdir(), 'caremate-mvp-'));
  try {
    execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out], {
      cwd: path.join(root, 'demo-b'),
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        CAREMATE_MVP: '1',
        // .env.local의 실제 주소가 들어가지 않게 한다.
        EXPO_NO_DOTENV: '1',
        EXPO_PUBLIC_SUPABASE_URL: PLACE,
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'caremate-mvp',
      },
    });
    const scripts = readFileSync(path.join(out, 'index.html'), 'utf8').match(
      /<script src="[^"]+"[^>]*><\/script>/g,
    );
    const code = path.join(out, '_expo/static/js/web');
    let places = 0;
    for (const name of readdirSync(code)) {
      const file = path.join(code, name);
      const source = readFileSync(file, 'utf8').replaceAll(
        new RegExp(`(["'\`])${PLACE}\\1`, 'g'),
        () => {
          places += 1;
          return 'window.location.origin';
        },
      );
      writeFileSync(file, source);
    }
    if (!scripts || places === 0) throw new Error('Expo 빌드의 모양이 달라졌어요.');
    cpSync(out, web, { recursive: true });
    return scripts.join('\n');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const buildBoot = () =>
  build({
    entryPoints: [path.join(here, 'web/boot.js')],
    outfile: path.join(web, 'boot.js'),
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    logLevel: 'error',
  });

const buildServer = () =>
  build({
    entryPoints: [path.join(here, 'server/main.js')],
    outfile: path.join(dist, 'server.mjs'),
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    loader: { '.sql': 'text' },
    // ws는 require를 쓴다.
    banner: {
      js: "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);",
    },
    external: ['bufferutil', 'utf-8-validate'],
    logLevel: 'error',
    plugins: [
      {
        name: 'edge-functions',
        setup(b) {
          // 서버 함수는 "npm:이름@버전"으로 가져온다. Anthropic은 키가 없을 때 예시 답을 쓰는 것으로 바꾼다.
          b.onResolve({ filter: /^npm:@anthropic-ai\/sdk@[\d.]+$/ }, () => ({
            path: path.join(here, 'server/anthropic.js'),
          }));
          b.onResolve({ filter: /^npm:/ }, ({ path: name, kind }) =>
            b.resolve(name.replace(/^npm:((?:@[^/]+\/)?[^@/]+)@[\d.]+/, '$1'), {
              kind,
              resolveDir: root,
            }),
          );
        },
      },
    ],
  });

rmSync(dist, { recursive: true, force: true });
mkdirSync(web, { recursive: true });
const scripts = buildWeb();
await Promise.all([buildBoot(), buildServer()]);
const demoB = path.join(root, 'demo-b');
for (const name of ['Medium', 'Bold', 'ExtraBold']) {
  cpSync(
    path.join(demoB, `fonts/Pretendard-${name}.woff2`),
    path.join(web, `fonts/Pretendard-${name}.woff2`),
  );
}
for (const name of ['past-visit', 'live-visit']) {
  cpSync(path.join(demoB, `audio/${name}.mp3`), path.join(web, `files/${name}.mp3`));
}
// 데모에 적어 둔 공개 키를 함께 쓴다.
const KEY = /<meta name="kakao-map-key" content="(\w*)">/;
const [key] = KEY.exec(readFileSync(path.join(root, 'demo/index.html'), 'utf8')) ?? [];
writeFileSync(
  path.join(web, 'index.html'),
  readFileSync(path.join(here, 'web/index.html'), 'utf8')
    .replace(KEY, (empty) => key ?? empty)
    .replace('<!-- 앱 -->', () => scripts),
);
process.stdout.write('mvp/dist를 만들었어요.\n');

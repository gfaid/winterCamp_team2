// 웹 데모 만들기: npm run demo → demo/index.html
// 앱, 서버 함수, 마이그레이션을 그대로 묶어 파일 하나에 넣는다. 자세한 내용은 README의 "웹 데모"를 본다.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const read = (...parts) => readFileSync(path.join(root, ...parts));
const FUNCTIONS = [
  'notify',
  'delete-data',
  'explain-sentence',
  'generate-questions',
  'stt-token',
  'summarize-visit',
];

/** 앱 화면 (Expo 웹 빌드) */
function buildApp() {
  const out = mkdtempSync(path.join(tmpdir(), 'caremate-demo-'));
  try {
    execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out], {
      cwd: root,
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        EXPO_OVERRIDE_METRO_CONFIG: path.join(here, 'metro.config.js'),
        // .env.local의 실제 주소가 데모에 들어가지 않게 한다.
        EXPO_NO_DOTENV: '1',
        EXPO_PUBLIC_SUPABASE_URL: 'https://demo.caremate.invalid',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'demo-anon',
        EXPO_PUBLIC_DEMO_MODE: 'true',
      },
    });
    const dir = path.join(out, '_expo/static/js/web');
    const files = readdirSync(dir).filter((name) => name.endsWith('.js'));
    // 실행을 시작하는 entry를 마지막에 둔다.
    const order = (name) =>
      name.startsWith('__expo-metro-runtime') ? 0 : name.startsWith('entry-') ? 2 : 1;
    return files
      .sort((a, b) => order(a) - order(b))
      .map((name) => readFileSync(path.join(dir, name), 'utf8'))
      .join('\n;')
      .replace(/\bwindow\.location\b/g, 'window.__demoLocation')
      .replace(/(["'])(\/assets\/[^"']+\.png)\1/g, (_, quote, file) => {
        const image = readFileSync(path.join(out, decodeURI(file))).toString('base64');
        return `${quote}data:image/png;base64,${image}${quote}`;
      });
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** 브라우저 안에서 도는 DB와 서버 함수 */
async function buildServer() {
  const migrations = readdirSync(path.join(root, 'supabase/migrations'))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const virtual = {
    'demo:migrations': [
      ...migrations.map((file, i) => `import m${i} from './supabase/migrations/${file}';`),
      `export default [${migrations.map((_, i) => `m${i}`).join(', ')}];`,
    ],
    'demo:functions': [
      'export default {',
      ...FUNCTIONS.map(
        (name) => `  '${name}': () => import('./supabase/functions/${name}/index.ts'),`,
      ),
      '};',
    ],
  };
  const result = await build({
    entryPoints: [path.join(here, 'src/main.js')],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    loader: { '.sql': 'text' },
    define: { 'import.meta.url': '"https://caremate.demo/"' },
    // PGlite가 Node에서만 쓰는 모듈
    external: ['fs', 'path', 'crypto', 'url', 'module', 'node:*'],
    logLevel: 'error',
    plugins: [
      {
        name: 'demo',
        setup(b) {
          b.onResolve({ filter: /^demo:/ }, ({ path: name }) => ({
            path: name,
            namespace: 'demo',
          }));
          b.onLoad({ filter: /.*/, namespace: 'demo' }, ({ path: name }) => ({
            contents: virtual[name].join('\n'),
            resolveDir: root,
          }));
          // Edge Function은 "npm:이름@버전"으로 가져온다.
          b.onResolve({ filter: /^npm:@anthropic-ai\/sdk/ }, () => ({
            path: path.join(here, 'src/anthropic.js'),
          }));
          b.onResolve({ filter: /^npm:/ }, ({ path: name, kind }) =>
            b.resolve(/^npm:((?:@[^/]+\/)?[^@/]+)/.exec(name)[1], { kind, resolveDir: root }),
          );
        },
      },
    ],
  });
  return result.outputFiles[0].text;
}

const [app, server] = await Promise.all([buildApp(), buildServer()]);
const engine = 'node_modules/@electric-sql/pglite/dist';
const packed = {
  server: gzipSync(server, { level: 9 }),
  app: gzipSync(app, { level: 9 }),
  pgliteWasm: gzipSync(read(engine, 'pglite.wasm'), { level: 9 }),
  initdbWasm: gzipSync(read(engine, 'initdb.wasm'), { level: 9 }),
  data: gzipSync(read(engine, 'pglite.data'), { level: 9 }),
};
const fonts = Object.fromEntries(
  ['Jua', 'NanumGothic', 'NanumGothicBold'].map((name) => [
    name,
    `data:font/woff2;base64,${read('demo/fonts', `${name}.woff2`).toString('base64')}`,
  ]),
);
const block = (id, content) => `<script type="text/plain" id="${id}">${content}</script>`;
const html = read('demo/template.html')
  .toString()
  .replace('<!-- 재료 -->', () =>
    [
      ...Object.entries(packed).map(([id, buffer]) =>
        block(`demo-${id}`, buffer.toString('base64')),
      ),
      block('demo-fonts', JSON.stringify(fonts)),
    ].join('\n'),
  );
writeFileSync(path.join(here, 'index.html'), html);
process.stdout.write(`demo/index.html ${(html.length / 1024 / 1024).toFixed(1)}MB\n`);

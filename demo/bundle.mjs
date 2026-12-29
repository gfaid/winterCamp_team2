// 앱, 서버 함수, 마이그레이션을 그대로 묶어 HTML 파일 하나에 넣는다. 데모A(demo)와 데모B(demo-b)가 함께 쓴다.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const FUNCTIONS = [
  'notify',
  'delete-data',
  'explain-sentence',
  'generate-questions',
  'stt-token',
  'summarize-visit',
];

/** 앱 화면 (Expo 웹 빌드) */
function buildApp({ project, env }) {
  const out = mkdtempSync(path.join(tmpdir(), 'caremate-demo-'));
  try {
    execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out], {
      cwd: project,
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        // .env.local의 실제 주소가 데모에 들어가지 않게 한다.
        EXPO_NO_DOTENV: '1',
        EXPO_PUBLIC_SUPABASE_URL: 'https://demo.caremate.invalid',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'demo-anon',
        EXPO_PUBLIC_DEMO_MODE: 'true',
        ...env,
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
async function buildServer({ extension }) {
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
    'demo:extension': [
      extension ? `export { default } from ${JSON.stringify(extension)};` : 'export default {};',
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

const block = (id, content) => `<script type="text/plain" id="${id}">${content}</script>`;
const dataUrl = (type, file) => `data:${type};base64,${readFileSync(file).toString('base64')}`;

/**
 * @param {object} options
 * @param {string} options.project Expo 프로젝트 폴더
 * @param {Record<string, string>} [options.env] 앱을 묶을 때 더할 환경변수
 * @param {string} [options.extension] 브라우저 안 서버에 더할 기능 (demo/src/extension.js 참고)
 * @param {string} options.template 휴대폰 틀과 안내 글
 * @param {Record<string, string>} options.fonts 글꼴 이름 → woff2 파일
 * @param {Record<string, { type: string, file: string }>} [options.files] 함께 넣을 파일
 * @param {string} options.output
 */
export async function buildDemo({ project, env, extension, template, fonts, files = {}, output }) {
  const [app, server] = await Promise.all([buildApp({ project, env }), buildServer({ extension })]);
  const engine = path.join(root, 'node_modules/@electric-sql/pglite/dist');
  const pack = (content) => gzipSync(content, { level: 9 }).toString('base64');
  const packed = {
    server: pack(server),
    app: pack(app),
    pgliteWasm: pack(readFileSync(path.join(engine, 'pglite.wasm'))),
    initdbWasm: pack(readFileSync(path.join(engine, 'initdb.wasm'))),
    data: pack(readFileSync(path.join(engine, 'pglite.data'))),
  };
  const mapValues = (object, change) =>
    JSON.stringify(Object.fromEntries(Object.entries(object).map(([k, v]) => [k, change(v)])));
  const html = readFileSync(template, 'utf8').replace('<!-- 재료 -->', () =>
    [
      ...Object.entries(packed).map(([id, content]) => block(`demo-${id}`, content)),
      block(
        'demo-fonts',
        mapValues(fonts, (file) => dataUrl('font/woff2', file)),
      ),
      block(
        'demo-files',
        mapValues(files, ({ type, file }) => dataUrl(type, file)),
      ),
      `<script>\n${readFileSync(path.join(here, 'boot.js'), 'utf8')}</script>`,
    ].join('\n'),
  );
  writeFileSync(output, html);
  const size = (html.length / 1024 / 1024).toFixed(1);
  process.stdout.write(`${path.relative(root, output)} ${size}MB\n`);
}

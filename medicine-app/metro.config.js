// 약 관리 앱을 묶을 때 쓰는 설정. 약 화면은 본 앱(src)과 데모B(demo-b)의 것을 그대로 쓰고,
// 서버에 저장하던 파일과 시험용 파일만 이 폴더의 것으로 바꾼다.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const root = path.resolve(__dirname, '..');
const config = getDefaultConfig(__dirname);
config.watchFolders = [root];
// 데모B가 묶어 둔 화면 목록을 다시 쓰지 않게 한다.
config.cacheVersion = 'medicine-app';
config.resolver.nodeModulesPaths = [path.join(root, 'node_modules')];

const ALIASES = [
  [/^@\/ui$/, path.join(root, 'demo-b/ui/index.ts')],
  [/^@b\/(.+)$/, path.join(root, 'demo-b/src')],
  [/^@\/(.+)$/, path.join(root, 'src')],
];

/** 이 앱에서 바꿔 쓰는 파일. 내보내는 이름이 같은지는 src/__tests__/replaced.test.ts가 확인한다. */
const REPLACED = {
  'src/contracts/index.ts': 'session.ts',
  'src/lib/errorMessage.ts': 'errorMessage.ts',
  'src/features/medicines/api.ts': 'courses.ts',
  'src/features/medicines/readBag.ts': 'readBag.ts',
  'src/features/medicines/TestSettings.tsx': 'TestSettings.ts',
  'demo-b/src/medicine/useMedicines.ts': 'useMedicines.ts',
  'demo-b/src/prescriptions/usePrescriptions.ts': 'usePrescriptions.ts',
  'demo-b/src/profile/profile.ts': 'profile.ts',
};
/** 서버 연결과 시험용 설정이 실수로 들어오면 앱을 만들지 않는다. */
const FORBIDDEN = ['src/lib/supabase.ts', 'src/lib/env.ts', 'demo-b/src/lib/db.ts'];

config.resolver.resolveRequest = (context, name, platform) => {
  const alias = ALIASES.find(([pattern]) => pattern.test(name));
  const inside = alias?.[0].exec(name)[1];
  const target = alias ? (inside ? path.join(alias[1], inside) : alias[1]) : name;
  const found = context.resolveRequest(context, target, platform);
  if (found.type !== 'sourceFile') return found;
  const file = path.relative(root, found.filePath).split(path.sep).join('/');
  if (FORBIDDEN.includes(file)) {
    throw new Error(`약 관리 앱에 넣을 수 없는 파일이에요: ${file} (${context.originModulePath})`);
  }
  const own = REPLACED[file];
  return own ? { ...found, filePath: path.join(__dirname, 'src', own) } : found;
};

module.exports = config;

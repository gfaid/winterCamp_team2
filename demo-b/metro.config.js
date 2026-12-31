// 데모B 화면을 웹으로 묶을 때 쓰는 설정. 앱 소스(../src)는 그대로 쓰고, 화면 부품(@/ui)과 마이크만 데모B 것으로 바꾼다.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const root = path.resolve(__dirname, '..');
const config = getDefaultConfig(__dirname);
config.watchFolders = [root];
config.resolver.nodeModulesPaths = [path.join(root, 'node_modules')];

const ALIASES = [
  [/^@\/ui$/, path.join(__dirname, 'ui/index.ts')],
  [/^@b\/(.+)$/, path.join(__dirname, 'src')],
  [/^@\/(.+)$/, path.join(root, 'src')],
];

config.resolver.resolveRequest = (context, name, platform) => {
  if (/(^|\/)recorder$/.test(name) && context.originModulePath.includes('/src/features/visit/')) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'stubs/recorder.js') };
  }
  for (const [pattern, target] of ALIASES) {
    const match = pattern.exec(name);
    if (match) {
      return context.resolveRequest(
        context,
        match[1] ? path.join(target, match[1]) : target,
        platform,
      );
    }
  }
  return context.resolveRequest(context, name, platform);
};

// mvp/build.mjs도 이 화면을 묶는다. 바꿀 것은 mvp/metro.js에 있다.
module.exports = process.env.CAREMATE_MVP ? require('../mvp/metro')(config) : config;

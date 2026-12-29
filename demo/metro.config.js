// 웹 데모를 만들 때만 쓰는 설정. 앱 소스는 그대로 두고 마이크와 글꼴 파일만 바꿔 끼운다.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(path.resolve(__dirname, '..'));
const stub = (name) => ({ type: 'sourceFile', filePath: path.join(__dirname, 'stubs', name) });
const FONTS = {
  '@expo-google-fonts/jua/400Regular': 'jua-400.js',
  '@expo-google-fonts/nanum-gothic/400Regular': 'nanum-400.js',
  '@expo-google-fonts/nanum-gothic/700Bold': 'nanum-700.js',
};

config.resolver.resolveRequest = (context, name, platform) => {
  if (FONTS[name]) return stub(FONTS[name]);
  if (/(^|\/)recorder$/.test(name) && context.originModulePath.includes('/src/features/visit/')) {
    return stub('recorder.js');
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;

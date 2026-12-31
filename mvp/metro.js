// 화면은 데모B(demo-b)의 소스를 그대로 쓴다. 데모 페이지에서만 뜻이 있던 세 가지만 MVP 것으로 바꾼다.
const path = require('path');

const web = path.join(__dirname, 'web');

module.exports = (config) => {
  const inDemoB = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    const file = (filePath) => ({ type: 'sourceFile', filePath: path.join(web, filePath) });
    const from = context.originModulePath;
    if (/(^|\/)recorder$/.test(name) && from.includes('/src/features/visit/')) {
      return file('recorder.js');
    }
    if (name === '@b/push/PhonePushes') return file('NewsBanner.tsx');
    if (/(^|\/)demoAccounts$/.test(name) && !from.startsWith(web)) return file('sampleAccounts.ts');
    return inDemoB(context, name, platform);
  };
  return config;
};

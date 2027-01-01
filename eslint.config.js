const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*', 'android/*', 'ios/*', 'medicine-app/android/*', 'src/types/database.ts'] },
  {
    // 음성, 대화, 요약이 로그에 남지 않도록 콘솔 출력을 막는다 (계약 6절 7항).
    rules: { 'no-console': 'error' },
  },
  {
    // Edge Function은 Deno가 import를 검사한다.
    files: ['supabase/**/*.ts'],
    rules: { 'import/no-unresolved': 'off' },
  },
  {
    // demo: 로 시작하는 이름은 demo/bundle.mjs가 만들어 넣는다.
    files: ['demo/src/**/*.js'],
    rules: { 'import/no-unresolved': ['error', { ignore: ['^demo:'] }] },
  },
  {
    // demo-b와 medicine-app의 tsconfig.json, metro.config.js가 정하는 이름이다. 타입 검사가 확인한다.
    files: ['demo-b/**/*.{ts,tsx}', 'medicine-app/**/*.{ts,tsx}'],
    rules: { 'import/no-unresolved': ['error', { ignore: ['^@b/', '^@/ui$', '^react-dom$'] }] },
  },
  {
    // 개발자가 직접 실행하는 평가 스크립트는 결과를 화면에 출력한다. 가상 대화만 쓴다.
    files: ['supabase/functions/**/eval/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
]);

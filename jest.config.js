module.exports = {
  preset: 'jest-expo',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@b/(.*)$': '<rootDir>/demo-b/src/$1',
  },
  setupFiles: ['<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/supabase/',
    '/dist/',
    '/mvp/',
    '/prescription-scan/',
    '/prescription-scan-v2/',
    '/prescription-scan-v3/',
  ],
  // 따로 설치한 패키지가 본 앱의 것과 겹쳐 보이지 않게 한다.
  modulePathIgnorePatterns: [
    '<rootDir>/prescription-scan/',
    '<rootDir>/prescription-scan-v2/',
    '<rootDir>/prescription-scan-v3/',
  ],
};

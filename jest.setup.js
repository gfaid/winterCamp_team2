/* global jest */
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// 휴대폰에서만 도는 글자 인식
jest.mock('rn-mlkit-ocr', () => ({ recognizeText: jest.fn() }));

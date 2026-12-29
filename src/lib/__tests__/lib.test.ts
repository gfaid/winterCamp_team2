import { pathFromData } from '@/features/notifications/api';
import { sessionStorage } from '../sessionStorage';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockStore.set(key, value),
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));

describe('sessionStorage', () => {
  beforeEach(() => mockStore.clear());

  test('긴 세션을 나눠 저장하고 그대로 되돌린다', async () => {
    const session = '가나다abc'.repeat(700);
    await sessionStorage.setItem('s', session);
    expect(await sessionStorage.getItem('s')).toBe(session);
    const longest = Math.max(...[...mockStore.values()].map((v) => new TextEncoder().encode(v).length));
    expect(longest).toBeLessThanOrEqual(2048);
  });

  test('짧은 값으로 바꾸거나 지우면 이전 조각이 남지 않는다', async () => {
    await sessionStorage.setItem('s', 'x'.repeat(3000));
    await sessionStorage.setItem('s', 'short');
    expect(await sessionStorage.getItem('s')).toBe('short');
    expect(mockStore.size).toBe(2);
    await sessionStorage.removeItem('s');
    expect(await sessionStorage.getItem('s')).toBeNull();
    expect(mockStore.size).toBe(0);
  });
});

test('알림의 path는 앱 안의 경로만 받는다', () => {
  expect(pathFromData({ path: '/records/1' })).toBe('/records/1');
  expect(pathFromData({ path: 'https://example.com' })).toBeNull();
  expect(pathFromData({ path: '//example.com' })).toBeNull();
  expect(pathFromData(null)).toBeNull();
});

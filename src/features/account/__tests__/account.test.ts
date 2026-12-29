import { errorMessage } from '@/lib/errorMessage';
import { formatDate, today } from '@/lib/format';

import { currentConsents } from '../account';
import { authMessage } from '../auth';
import { fromLines, toLines } from '../healthText';

jest.mock('@/features/visit/deviceData', () => ({}));

test('가장 최근 동의가 현재 상태다', () => {
  expect(
    currentConsents([
      { kind: 'health_profile', granted: false },
      { kind: 'privacy', granted: true },
      { kind: 'health_profile', granted: true },
    ]),
  ).toEqual({ health_profile: false, privacy: true });
});

test('건강 정보는 한 줄에 하나씩, 빈 줄과 중복 없이 저장한다', () => {
  expect(fromLines(' 가상병 \n\n가상약\n가상병')).toEqual(['가상병', '가상약']);
  expect(toLines(['가', '나'])).toBe('가\n나');
  expect(toLines(null)).toBe('');
});

test('서버 오류는 쉬운 말로 바꾸고 원문을 보이지 않는다', () => {
  expect(errorMessage({ message: 'subscription_full' })).toContain('자리가 모두 찼어요');
  expect(errorMessage({ message: 'TypeError: Failed to fetch' })).toContain('인터넷');
  expect(errorMessage({ message: 'column "x" does not exist' })).not.toContain('column');
  expect(authMessage({ code: 'invalid_credentials' })).toContain('맞지 않아요');
  expect(authMessage({ name: 'AuthRetryableFetchError' })).toContain('인터넷');
});

test('날짜만 있는 값은 시간대 때문에 하루가 밀리지 않는다', () => {
  expect(formatDate('2026-03-20')).toBe('3월 20일 (금)');
  expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});

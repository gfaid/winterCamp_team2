import { fireEvent, render, screen } from '@testing-library/react-native';

import { checkBag } from '../checkBag';
import type { Course, CourseInput } from '../course';
import { ResultScreen } from '../ResultScreen';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const input = (name: string, dispensedOn: string): CourseInput => ({
  name,
  ingredient: '',
  dispensedOn,
  days: 5,
});
const old: Course = {
  ...input('심바스타틴정', '2026-12-10'),
  id: '1',
  status: 'registered',
  unrecognized: false,
  warning: '',
};
async function show(dispensedOn: string) {
  const check = await checkBag([input('클래리트로마이신정', dispensedOn)], [old], false);
  if (check.kind !== 'checked') throw new Error('missing');
  await render(<ResultScreen results={check.results} />);
}

test('함께 먹으면 안 되면 경고창이 뜨고, 닫으면 내용이 남는다', async () => {
  await show('2026-12-12');
  expect(screen.getByText('⚠ 함께 먹으면 안 되는 약이 있어요')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '내용 보기' }));
  expect(screen.queryByText('⚠ 함께 먹으면 안 되는 약이 있어요')).toBeNull();
  expect(screen.getByText('⚠ 확인이 필요해요 1')).toBeTruthy();
  expect(screen.getByText(/기간이 겹쳐서 비교한 약 • 심바스타틴정/)).toBeTruthy();
});

test('기간이 겹치지 않으면 경고창 없이 비교하지 않은 약을 알린다', async () => {
  await show('2026-12-20');
  expect(screen.queryByText('⚠ 함께 먹으면 안 되는 약이 있어요')).toBeNull();
  expect(screen.getByText(/기간이 안 겹쳐서 비교하지 않은 약 • 심바스타틴정/)).toBeTruthy();
});

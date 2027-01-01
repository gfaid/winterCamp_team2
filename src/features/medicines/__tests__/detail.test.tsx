import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmCourse, useCourses } from '../api';
import type { Course } from '../course';
import { DetailScreen } from '../DetailScreen';

jest.mock('@/contracts', () => ({ useSession: () => ({ userId: 'me', loading: false }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('@/lib/useRefreshOnFocus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('../api', () => ({
  confirmCourse: jest.fn(),
  useCourses: jest.fn(),
  coursesKey: () => ['courses'],
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const course: Course = {
  id: '1',
  name: '새약',
  ingredient: '',
  dispensedOn: '2026-12-10',
  days: 5,
  status: 'needs_check',
  unrecognized: false,
  warning: '기존약: 이유',
};

async function show(changes: Partial<Course> = {}) {
  jest.mocked(useCourses).mockReturnValue({
    data: [
      { ...course, ...changes },
      { ...course, id: '2', name: '겹치는약', status: 'registered', dispensedOn: '2026-12-14' },
      { ...course, id: '3', name: '안겹치는약', dispensedOn: '2026-12-15' },
    ],
  } as ReturnType<typeof useCourses>);
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <DetailScreen courseId="1" />
    </QueryClientProvider>,
  );
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => jest.clearAllMocks());

test('이유와 기간이 겹치는 약만 보이고, 한 번 더 물은 뒤 확인으로 바꾼다', async () => {
  await show();
  expect(screen.getByText('기존약: 이유')).toBeTruthy();
  expect(screen.getByText('겹치는약')).toBeTruthy();
  expect(screen.queryByText('안겹치는약')).toBeNull();
  await press('"확인"으로 바꾸기');
  expect(confirmCourse).not.toHaveBeenCalled();
  await press('네, 확인했어요');
  await waitFor(() => expect(confirmCourse).toHaveBeenCalledWith('1'));
});

test('경고에 나온 약과 함께 먹는 기간을 보인다', async () => {
  await show({ warning: '겹치는약: 이유' });
  expect(screen.getByText(/함께 먹는 기간 \(겹치는약\): 12월 14일.*~ 12월 14일/)).toBeTruthy();
});

test('바꾸지 못하면 알리고 표시를 그대로 둔다', async () => {
  jest.mocked(confirmCourse).mockRejectedValue(new TypeError('Failed to fetch'));
  await show();
  await press('"확인"으로 바꾸기');
  await press('네, 확인했어요');
  expect(await screen.findByText(/다시 시도해 주세요/)).toBeTruthy();
  expect(screen.getByText('⚠ 확인 필요')).toBeTruthy();
});

test('확인한 미인식 약은 태그가 남고 다시 바꿀 수 없다', async () => {
  await show({ status: 'confirmed', unrecognized: true, warning: '' });
  expect(screen.getByText('✓ 확인함')).toBeTruthy();
  expect(screen.getByText(/미인식/)).toBeTruthy();
  expect(screen.queryByText('"확인"으로 바꾸기')).toBeNull();
});

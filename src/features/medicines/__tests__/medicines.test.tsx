import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { today } from '@/lib/format';

import { addCourses, fetchCourses, useCourses } from '../api';
import { type Course, dateError, daysError, lastDay, toCourse } from '../course';
import { ReviewScreen } from '../ReviewScreen';
import { ScheduleScreen } from '../ScheduleScreen';

const onChecked = jest.fn();
jest.mock('@/contracts', () => ({ useSession: () => ({ userId: 'me', loading: false }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('@/lib/useRefreshOnFocus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('../api', () => ({
  addCourses: jest.fn(),
  fetchCourses: jest.fn(),
  useCourses: jest.fn(),
  coursesKey: (id: string) => ['medicationCourses', id],
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(fetchCourses).mockResolvedValue([]);
});

test('마지막 날은 조제일을 포함해 센다', () => {
  expect(lastDay({ dispensedOn: '2026-12-31', days: 1 })).toBe('2026-12-31');
  expect(lastDay({ dispensedOn: '2026-12-31', days: 7 })).toBe('2027-01-06');
  expect(lastDay({ dispensedOn: '2028-02-28', days: 2 })).toBe('2028-02-29');
});

test('적은 내용을 확인한다', () => {
  const now = '2026-12-31';
  const medicine = { name: ' 가상약 ', ingredient: '', days: '3' };
  expect(toCourse('2026-12-30', medicine, now)).toEqual({
    name: '가상약',
    ingredient: '',
    dispensedOn: '2026-12-30',
    days: 3,
  });
  for (const wrong of ['2026-02-30', '12월 30일', '2027-01-01']) {
    expect(toCourse(wrong, medicine, now)).toBeNull();
    expect(dateError(wrong, now)).toBeTruthy();
  }
  for (const wrong of ['0', '366', '1.5', '칠']) {
    expect(toCourse('2026-12-30', { ...medicine, days: wrong }, now)).toBeNull();
    expect(daysError(wrong)).toBeTruthy();
  }
  // 아직 안 적은 칸은 저장만 막고 잘못이라고 하지 않는다.
  expect(toCourse('2026-12-30', { ...medicine, name: ' ' }, now)).toBeNull();
  expect(toCourse('', { ...medicine, days: '' }, now)).toBeNull();
  expect([dateError('', now), daysError('')]).toEqual([null, null]);
});

async function fillForm() {
  await render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } })}
    >
      <ReviewScreen onChecked={onChecked} />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('button', { name: '맞아요' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('이름'), '암로디핀정');
  await fireEvent.changeText(screen.getByLabelText('조제일'), today());
  await fireEvent.changeText(screen.getByLabelText('먹는 날 수'), '3');
  await fireEvent.press(screen.getByRole('button', { name: '맞아요' }));
}

test('맞아요를 누르면 저장하고 결과를 보인다', async () => {
  jest.mocked(addCourses).mockResolvedValue();
  await fillForm();
  await waitFor(() => expect(onChecked).toHaveBeenCalled());
  expect(jest.mocked(addCourses).mock.calls[0]?.[0]).toEqual([
    {
      name: '암로디핀정',
      ingredient: '',
      dispensedOn: today(),
      days: 3,
      status: 'registered',
      unrecognized: false,
      warning: '',
    },
  ]);
});

test('인터넷이 끊기면 다시 시도하라고 알리고 적은 내용을 남긴다', async () => {
  jest.mocked(addCourses).mockRejectedValue(new TypeError('Failed to fetch'));
  await fillForm();
  expect(await screen.findByText(/다시 시도해 주세요/)).toBeTruthy();
  expect(onChecked).not.toHaveBeenCalled();
  expect(screen.getByLabelText('이름').props.value).toBe('암로디핀정');
});

test('먹는 약과 지난 약을 나누고, 확인이 필요한 약을 표시한다', async () => {
  const course: Course = {
    id: '1',
    name: '지금약',
    ingredient: '',
    dispensedOn: today(),
    days: 1,
    status: 'needs_check',
    unrecognized: false,
    warning: '다른약: 이유',
  };
  jest.mocked(useCourses).mockReturnValue({
    data: [
      course,
      { ...course, id: '2', status: 'unchecked', unrecognized: true },
      { ...course, id: '3', status: 'registered', dispensedOn: '2020-01-01' },
    ],
  } as ReturnType<typeof useCourses>);
  await render(<ScheduleScreen />);
  expect(screen.getByText('끝남')).toBeTruthy();
  expect(screen.getByText('⚠ 확인 필요')).toBeTruthy();
  expect(screen.getByText('다른약: 이유')).toBeTruthy();
  expect(screen.getByText('미인식')).toBeTruthy();
  expect(screen.queryByText('확인 전')).toBeNull();
});

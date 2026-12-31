import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { today } from '@/lib/format';

import { addCourse, useCourses } from '../api';
import { type Course, lastDay, readDraft } from '../course';
import { ReviewScreen } from '../ReviewScreen';
import { ScheduleScreen } from '../ScheduleScreen';

const mockBack = jest.fn();
jest.mock('@/contracts', () => ({ useSession: () => ({ userId: 'me', loading: false }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: mockBack }) }));
jest.mock('@/lib/useRefreshOnFocus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('../api', () => ({
  addCourse: jest.fn(),
  useCourses: jest.fn(),
  coursesKey: (id: string) => ['medicationCourses', id],
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

beforeEach(() => jest.clearAllMocks());

test('마지막 날은 조제일을 포함해 센다', () => {
  expect(lastDay({ dispensedOn: '2026-12-31', days: 1 })).toBe('2026-12-31');
  expect(lastDay({ dispensedOn: '2026-12-31', days: 7 })).toBe('2027-01-06');
  expect(lastDay({ dispensedOn: '2028-02-28', days: 2 })).toBe('2028-02-29');
});

test('적은 내용을 확인한다', () => {
  const draft = { name: ' 가상약 ', ingredient: '', dispensedOn: '2026-12-30', days: '3' };
  const read = (changes: Partial<typeof draft>) => readDraft({ ...draft, ...changes }, '2026-12-31');
  expect(read({}).input).toEqual({
    name: '가상약',
    ingredient: '',
    dispensedOn: '2026-12-30',
    days: 3,
  });
  for (const wrong of ['2026-02-30', '12월 30일', '2027-01-01']) {
    expect(read({ dispensedOn: wrong }).input).toBeNull();
    expect(read({ dispensedOn: wrong }).errors.dispensedOn).toBeTruthy();
  }
  for (const wrong of ['0', '366', '1.5', '칠']) {
    expect(read({ days: wrong }).input).toBeNull();
    expect(read({ days: wrong }).errors.days).toBeTruthy();
  }
  // 아직 안 적은 칸은 저장만 막고 잘못이라고 하지 않는다.
  expect(read({ name: ' ' }).input).toBeNull();
  expect(read({ dispensedOn: '', days: '' })).toEqual({
    input: null,
    errors: { dispensedOn: null, days: null },
  });
});

async function fillForm() {
  await render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } })}
    >
      <ReviewScreen />
    </QueryClientProvider>,
  );
  expect(screen.getByRole('button', { name: '맞아요' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('약 이름'), '가상약');
  await fireEvent.changeText(screen.getByLabelText('조제일'), today());
  await fireEvent.changeText(screen.getByLabelText('며칠 치인가요?'), '3');
  await fireEvent.press(screen.getByRole('button', { name: '맞아요' }));
}

test('맞아요를 누르면 저장하고 일정으로 돌아간다', async () => {
  jest.mocked(addCourse).mockResolvedValue();
  await fillForm();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(jest.mocked(addCourse).mock.calls[0]?.[0]).toEqual({
    name: '가상약',
    ingredient: '',
    dispensedOn: today(),
    days: 3,
  });
});

test('인터넷이 끊기면 다시 시도하라고 알리고 적은 내용을 남긴다', async () => {
  jest.mocked(addCourse).mockRejectedValue(new TypeError('Failed to fetch'));
  await fillForm();
  expect(await screen.findByText(/다시 시도해 주세요/)).toBeTruthy();
  expect(mockBack).not.toHaveBeenCalled();
  expect(screen.getByLabelText('약 이름').props.value).toBe('가상약');
});

test('먹는 약과 지난 약을 나누고, 확인 전이라고 알린다', async () => {
  const course: Course = { id: '1', name: '지금약', ingredient: '', dispensedOn: today(), days: 1 };
  jest.mocked(useCourses).mockReturnValue({
    data: [course, { ...course, id: '2', name: '예전약', dispensedOn: '2020-01-01' }],
  } as ReturnType<typeof useCourses>);
  await render(<ScheduleScreen />);
  expect(screen.getByText('오늘까지')).toBeTruthy();
  expect(screen.getByText('끝남')).toBeTruthy();
  expect(screen.getAllByText('확인 전')).toHaveLength(2);
  expect(screen.getByText(/의사나 약사에게 확인하세요/)).toBeTruthy();
});

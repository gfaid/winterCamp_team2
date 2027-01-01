import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { CameraDeniedError, discardPhoto, pickPhoto } from '@/features/records/scan/photo';

import { AddScreen } from '../AddScreen';
import { addCourses, fetchCourses } from '../api';
import { readBag } from '../readBag';

jest.mock('@/contracts', () => ({ useSession: () => ({ userId: 'me', loading: false }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/env', () => ({ env: { demoMode: true } }));
jest.mock('@/features/records/scan/photo', () => ({
  CameraDeniedError: class extends Error {},
  pickPhoto: jest.fn(),
  discardPhoto: jest.fn(),
}));
jest.mock('../api', () => ({
  addCourses: jest.fn(),
  fetchCourses: jest.fn(),
  coursesKey: () => ['courses'],
}));
jest.mock('../readBag', () => {
  const actual = jest.requireActual('../readBag');
  return { ...actual, readBag: jest.fn(actual.readBag) };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

beforeEach(async () => {
  jest.clearAllMocks();
  jest.mocked(pickPhoto).mockResolvedValue('file:///photo.jpg');
  jest.mocked(fetchCourses).mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <AddScreen />
    </QueryClientProvider>,
  );
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

test('잘 읽히면 약을 모두 보이고, 뺀 약은 저장하지 않는다', async () => {
  await press('사진 찍기');
  expect(await screen.findByLabelText('2번 약 이름')).toBeTruthy();
  expect(discardPhoto).toHaveBeenCalledWith('file:///photo.jpg');
  expect(screen.getByText(/시험용 예시예요/)).toBeTruthy();
  await press('1번 약 빼기');
  await press('맞아요');
  await waitFor(() => expect(addCourses).toHaveBeenCalled());
  expect(jest.mocked(addCourses).mock.calls[0]?.[0]).toMatchObject([
    { name: '암로디핀정', days: 7 },
  ]);
});

test('사진에서 빠진 약을 더 적을 수 있다', async () => {
  await press('사진 찍기');
  await screen.findByLabelText('2번 약 이름');
  await press('약 더 적기');
  expect(screen.getByLabelText('3번 약 이름').props.value).toBe('');
  expect(screen.getByRole('button', { name: '맞아요' })).toBeDisabled();
});

test('다시 찍기 5번 뒤에도 안 읽히면 직접 적는다', async () => {
  await fireEvent.press(screen.getByRole('radio', { name: '잘 안 읽힘' }));
  await press('사진 찍기');
  for (const left of [5, 4, 3, 2, 1]) {
    expect(await screen.findByText(new RegExp(`${left}번 더 찍을 수 있어요`))).toBeTruthy();
    expect(screen.queryByText('직접 적기')).toBeNull();
    await press('다시 찍기');
  }
  expect(await screen.findByText('글자를 읽지 못했어요')).toBeTruthy();
  expect(pickPhoto).toHaveBeenCalledTimes(6); // 처음 1번 + 다시 찍기 5번
  expect(discardPhoto).toHaveBeenCalledTimes(6);
  await press('직접 적기');
  expect(screen.getByLabelText('이름').props.value).toBe('');
});

test('사진을 찍지 않고 처음부터 직접 적을 수 있다', async () => {
  await press('직접 적기');
  expect(screen.getByLabelText('이름').props.value).toBe('');
  expect(pickPhoto).not.toHaveBeenCalled();
});

test('찍지 않고 돌아오면 횟수를 세지 않는다', async () => {
  jest.mocked(pickPhoto).mockResolvedValue(null);
  await press('사진 찍기');
  expect(await screen.findByRole('button', { name: '사진 찍기' })).toBeEnabled();
  expect(screen.queryByText(/더 찍을 수 있어요/)).toBeNull();
});

test('읽다가 실패해도 사진을 지우고 다시 찍게 한다', async () => {
  jest.mocked(readBag).mockRejectedValueOnce(new Error('x'));
  await press('사진 찍기');
  expect(await screen.findByText(/5번 더 찍을 수 있어요/)).toBeTruthy();
  expect(discardPhoto).toHaveBeenCalledTimes(1);
});

test('카메라를 허용하지 않으면 직접 적을 수 있다', async () => {
  jest.mocked(pickPhoto).mockRejectedValue(new CameraDeniedError());
  await press('사진 찍기');
  expect(await screen.findByText(/카메라를 쓸 수 없어요/)).toBeTruthy();
  await press('직접 적기');
  expect(screen.getByLabelText('이름')).toBeTruthy();
});

test('자료에 없는 약은 이름을 한 번 확인한 뒤 미인식으로 저장한다', async () => {
  await fireEvent.press(screen.getByRole('radio', { name: /자료에 없는 약/ }));
  await press('사진 찍기');
  await screen.findByRole('button', { name: '맞아요' });
  await press('맞아요');
  expect(await screen.findByText(/자료에서 찾지 못했어요/)).toBeTruthy();
  expect(addCourses).not.toHaveBeenCalled();
  await press('맞아요');
  expect(await screen.findByText('약을 찾지 못했어요 1')).toBeTruthy();
  expect(screen.getByText(/함께 먹어도 되는지 확인하지 못했습니다/)).toBeTruthy();
  expect(jest.mocked(addCourses).mock.calls[0]?.[0]).toMatchObject([
    { name: '예시약', status: 'unchecked', unrecognized: true },
  ]);
});

test('기존 약을 불러오지 못하면 저장하지 않는다', async () => {
  jest.mocked(fetchCourses).mockRejectedValue(new TypeError('Failed to fetch'));
  await press('사진 찍기');
  await screen.findByRole('button', { name: '맞아요' });
  await press('맞아요');
  expect(await screen.findByText(/다시 시도해 주세요/)).toBeTruthy();
  expect(addCourses).not.toHaveBeenCalled();
});

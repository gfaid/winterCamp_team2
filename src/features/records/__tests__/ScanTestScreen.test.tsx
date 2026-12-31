import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { CameraDeniedError, discardPhoto, pickPhoto } from '../scan/photo';
import { readText } from '../scan/readText';
import { ScanTestScreen } from '../screens/ScanTestScreen';

jest.mock('../scan/photo', () => ({
  CameraDeniedError: class extends Error {},
  pickPhoto: jest.fn(),
  discardPhoto: jest.fn(),
}));
jest.mock('../scan/readText', () => ({ canReadText: true, readText: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

beforeEach(() => jest.clearAllMocks());

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ScanTestScreen />
    </QueryClientProvider>,
  );

test('읽은 성분을 확인 안 됨으로 보이고, 나가면 사진을 지운다', async () => {
  jest.mocked(pickPhoto).mockResolvedValue('file:///cache/a.jpg');
  jest.mocked(readText).mockResolvedValue([
    { text: '유효성분: 심바스타틴 20mg', score: 0.93, frame: { x: 0, y: 0, width: 9, height: 9 } },
  ]);
  const view = await show();
  await fireEvent.press(screen.getByText('사진 찍기'));
  expect(await screen.findByText('심바스타틴')).toBeTruthy();
  expect(screen.getByText('20mg')).toBeTruthy();
  expect(screen.getByText('확인 안 됨')).toBeTruthy();
  expect(screen.getByText(/\(93%\)/)).toBeTruthy();
  expect(discardPhoto).not.toHaveBeenCalled();
  await view.unmount();
  expect(discardPhoto).toHaveBeenCalledWith('file:///cache/a.jpg');
});

test('카메라를 허락하지 않으면 여는 방법을 알린다', async () => {
  jest.mocked(pickPhoto).mockRejectedValue(new CameraDeniedError());
  await show();
  await fireEvent.press(screen.getByText('사진 찍기'));
  expect(await screen.findByText(/카메라를 허용해 주세요/)).toBeTruthy();
  expect(readText).not.toHaveBeenCalled();
});

test('사진 고르기를 그만두면 아무것도 읽지 않는다', async () => {
  jest.mocked(pickPhoto).mockResolvedValue(null);
  await show();
  await fireEvent.press(screen.getByText('앨범에서 고르기'));
  expect(readText).not.toHaveBeenCalled();
});

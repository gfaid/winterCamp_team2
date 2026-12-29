/** 동의 전과 거절 상태에서 마이크가 켜지지 않는다. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { type Visit, VisitSession } from '../VisitSession';

const mockStream = {
  start: jest.fn(async () => {}),
  stop: jest.fn(),
  startFileRecordingAsync: jest.fn(async () => ({ uri: 'file://x.wav' })),
  stopFileRecordingAsync: jest.fn(async () => ({})),
};
const mockPermission = jest.fn(async () => ({ granted: true }));

jest.mock('expo-audio', () => ({
  useAudioStream: () => ({ stream: mockStream }),
  requestRecordingPermissionsAsync: () => mockPermission(),
  setAudioModeAsync: async () => {},
}));
jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  File: class {
    exists = false;
    size = 0;
    uri = 'file://x.wav';
    delete() {}
  },
  Directory: class {
    create() {}
  },
}));
jest.mock('expo-notifications', () => ({ setNotificationHandler: () => {} }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ replace: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: unknown }) => children,
}));
const mockGate: { current: Promise<void> } = { current: Promise.resolve() };

jest.mock('@/lib/supabase', () => {
  const query: Record<string, unknown> = {};
  for (const name of ['select', 'eq', 'order', 'update', 'upsert']) query[name] = () => query;
  query.maybeSingle = async () => {
    await mockGate.current;
    return { data: null, error: null };
  };
  query.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    supabase: { from: () => query, channel: () => channel, removeChannel: async () => {} },
  };
});

const visit = (consent: string, status: string): Visit => ({
  id: 'v1',
  patient_id: 'p1',
  status,
  consent,
  started_at: null,
  manual_note: '',
});

const microphoneUntouched = () => {
  expect(mockPermission).not.toHaveBeenCalled();
  expect(mockStream.start).not.toHaveBeenCalled();
};

beforeEach(() => jest.clearAllMocks());

test('동의 전', async () => {
  await render(<VisitSession visit={visit('unknown', 'arrived')} onChanged={async () => {}} />);
  expect(screen.getByText('선생님, 진료 내용을 기억하려고 녹음해도 될까요?')).toBeTruthy();
  microphoneUntouched();
});

test('거절: 메모만 보이고 녹음 버튼이 없다', async () => {
  await render(<VisitSession visit={visit('declined', 'in_progress')} onChanged={async () => {}} />);
  expect(screen.getByText('진료 메모')).toBeTruthy();
  expect(screen.getByText('지금은 녹음하고 있지 않아요.')).toBeTruthy();
  expect(screen.queryByText('녹음 시작')).toBeNull();
  microphoneUntouched();
});

test('녹음 없이 할게요를 눌러도 켜지 않는다', async () => {
  const view = await render(
    <VisitSession visit={visit('unknown', 'arrived')} onChanged={async () => {}} />,
  );
  await fireEvent.press(screen.getByText('녹음 없이 할게요'));
  await view.rerender(
    <VisitSession visit={visit('declined', 'in_progress')} onChanged={async () => {}} />,
  );
  microphoneUntouched();
});

test('다시 들어온 화면은 버튼을 눌러야 녹음한다', async () => {
  await render(<VisitSession visit={visit('granted', 'in_progress')} onChanged={async () => {}} />);
  microphoneUntouched();
  await fireEvent.press(screen.getByText('녹음 시작'));
  await waitFor(() => expect(mockStream.start).toHaveBeenCalled());
});

test('시작을 기다리는 동안 녹음 끄기를 누르면 마이크가 켜지지 않는다', async () => {
  let release = () => {};
  mockGate.current = new Promise<void>((resolve) => (release = resolve));
  await render(<VisitSession visit={visit('granted', 'in_progress')} onChanged={async () => {}} />);
  await fireEvent.press(screen.getByText('녹음 시작'));
  await fireEvent.press(screen.getByText('녹음 끄기'));
  release();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(mockStream.start).not.toHaveBeenCalled();
});

test('마이크가 켜지는 중에 끄면 바로 다시 끈다', async () => {
  mockGate.current = Promise.resolve();
  let started = () => {};
  mockStream.start.mockImplementationOnce(() => new Promise<void>((resolve) => (started = resolve)));
  await render(<VisitSession visit={visit('granted', 'in_progress')} onChanged={async () => {}} />);
  await fireEvent.press(screen.getByText('녹음 시작'));
  await waitFor(() => expect(mockStream.start).toHaveBeenCalled());
  expect(screen.queryByText('녹음 중')).toBeNull(); // 켜진 것을 확인하기 전
  await fireEvent.press(screen.getByText('녹음 끄기'));
  started();
  await waitFor(() => expect(mockStream.stop).toHaveBeenCalled());
});

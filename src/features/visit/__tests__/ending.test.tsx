/** 진료 끝내기를 누르면 녹음이 멈추고, 그때 남아 있던 질문만 고른다. */
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { BoardQuestion } from '../questionBoard';
import { useLiveVisit } from '../useLiveVisit';
import { type Visit, VisitSession } from '../VisitSession';

jest.mock('../useLiveVisit', () => ({ useLiveVisit: jest.fn() }));
jest.mock('../finish', () => ({ finishVisit: jest.fn() }));
jest.mock('@/contracts', () => ({ dismissQuestion: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ replace: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: unknown }) => children,
}));

const visit: Visit = {
  id: 'v1',
  patient_id: 'p1',
  status: 'in_progress',
  consent: 'granted',
  started_at: null,
  manual_note: '',
};
const stopRecording = jest.fn(async () => true);
const startRecording = jest.fn(async () => {});
const question = (id: string): BoardQuestion => ({ id, text: `질문 ${id}`, source: 'ai' });

function live(recording: 'on' | 'off', ids: string[]) {
  jest.mocked(useLiveVisit).mockReturnValue({
    board: { visible: ids.map(question), waiting: [], seenIds: [], seenTexts: [] },
    recording,
    sttStatus: 'connected',
    transcript: [],
    startRecording,
    stopRecording,
    asked: jest.fn(),
    skip: jest.fn(),
  } as unknown as ReturnType<typeof useLiveVisit>);
  return <VisitSession visit={visit} onChanged={async () => {}} />;
}

test('진료 끝내기에서 녹음을 멈추고, 뒤늦은 질문은 넣지 않고, 돌아가도 저절로 켜지 않는다', async () => {
  const view = await render(live('on', ['1', '2']));
  await fireEvent.press(screen.getByText('진료 끝내기'));
  expect(stopRecording).toHaveBeenCalledTimes(1);

  await view.rerender(live('off', ['1', '2', '3']));
  expect(screen.getByText('녹음을 마쳤어요')).toBeTruthy();
  expect(screen.getByText('질문 2')).toBeTruthy();
  expect(screen.queryByText('질문 3')).toBeNull();

  await fireEvent.press(screen.getByText('진료로 돌아가기'));
  expect(screen.getByText('지금은 녹음하고 있지 않아요.')).toBeTruthy();
  expect(startRecording).not.toHaveBeenCalled();
});

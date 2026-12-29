import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { RecordDetail } from '../api/recordDetail';
import { useRecordDetail } from '../hooks/useRecordDetail';
import { RecordDetailScreen } from '../screens/RecordDetailScreen';

jest.mock('@/contracts', () => ({ useSession: () => ({ userId: 'me', loading: false }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('expo-audio', () => ({}));
jest.mock('../hooks/useRecordDetail');
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const record: RecordDetail = {
  visitId: 'v',
  patientId: 'me',
  patientName: '김순자',
  isOwner: true,
  status: 'done',
  date: '2026-03-20T01:00:00Z',
  hospitalName: '가온내과',
  department: '내과',
  consent: 'declined',
  audioPath: null,
  audioExpiresAt: null,
  audioFound: false,
  canListen: true,
  canAddQuestion: true,
  sentences: [
    {
      id: 's',
      text: '혈당이 조금 높아요.',
      segmentSeqs: [],
      startMs: null,
      endMs: null,
      explanation: '설명',
    },
  ],
  details: [],
  medications: [{ id: 'm', name: '감기약', dosage: '', instruction: '', confirmed: false }],
  nextVisit: { date: '2026-06-20', confirmed: false },
};

async function show(changes: Partial<RecordDetail>) {
  jest.mocked(useRecordDetail).mockReturnValue({
    data: { ...record, ...changes },
    error: null,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useRecordDetail>);
  await render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}
    >
      <RecordDetailScreen visitId="v" />
    </QueryClientProvider>,
  );
}

test('본인에게는 확인, 대화 전문, 삭제가 보인다', async () => {
  await show({});
  expect(screen.getAllByText('⚠ 확인 안 됨')).toHaveLength(2);
  expect(screen.getAllByText('맞아요')).toHaveLength(2);
  expect(screen.getByText('대화 글로 보기')).toBeTruthy();
  expect(screen.getByText('기록 삭제')).toBeTruthy();
});

test('보호자에게는 읽기만 보인다', async () => {
  await show({ isOwner: false, canListen: false });
  expect(screen.getByText('김순자님의 기록')).toBeTruthy();
  for (const hidden of [
    '맞아요',
    '수정',
    '날짜 수정',
    '대화 글로 보기',
    '녹음 삭제',
    '기록 삭제',
  ]) {
    expect(screen.queryByText(hidden)).toBeNull();
  }
  await fireEvent.press(screen.getByText('혈당이 조금 높아요.'));
  expect(screen.getByText('녹음을 들을 권한이 없어요.')).toBeTruthy();
  expect(screen.queryByText(/녹음하지 않은|녹음이 없어요/)).toBeNull();
  expect(screen.getByText('설명')).toBeTruthy();
});

test('경로만 있고 파일이 없으면 녹음이 없다고 보여 주고 듣기 버튼을 숨긴다', async () => {
  const sentences = [{ ...record.sentences[0]!, startMs: 0, endMs: 1000 }];
  await show({ consent: 'granted', audioPath: 'me/v.wav', sentences });
  expect(screen.getByText('확인된 녹음이 없어요.')).toBeTruthy();
  await fireEvent.press(screen.getByText('혈당이 조금 높아요.'));
  expect(screen.queryByText('녹음 듣기')).toBeNull();
  expect(screen.getByText('녹음 삭제')).toBeTruthy(); // 확인만 실패했을 수 있어 지우기는 남긴다
});

test('정리 중과 실패 상태', async () => {
  await show({ status: 'processing' });
  expect(screen.getByText('내용을 정리하고 있어요')).toBeTruthy();
  expect(screen.queryByText('다시 시도')).toBeNull();
});

test('실패하면 다시 시도 버튼이 보인다', async () => {
  await show({ status: 'failed' });
  expect(screen.getByText('다시 시도')).toBeTruthy();
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Question } from '../api/questions';
import { useQuestions } from '../hooks/useQuestions';
import { authorLabel } from '../model/authorLabel';
import { QuestionsScreen } from '../screens/QuestionsScreen';

const mockWards = jest.fn();
jest.mock('@/contracts', () => ({
  useSession: () => ({ userId: 'me', loading: false }),
  useWards: () => mockWards(),
}));
jest.mock('../hooks/useQuestions');
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const question: Question = {
  id: 'q',
  text: '약은 언제까지 먹나요?',
  source: 'guardian',
  status: 'pending',
  answerNote: '',
  authorId: 'son',
  authorName: '김영수',
  evidenceLabel: null,
};

async function show(patientId?: string) {
  jest.mocked(useQuestions).mockReturnValue({
    list: { data: [question], error: null, refetch: jest.fn() },
    patientName: '김순자',
  } as unknown as ReturnType<typeof useQuestions>);
  await render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}
    >
      <QuestionsScreen patientId={patientId} />
    </QueryClientProvider>,
  );
}

test('본인은 누가 담았는지 보고 물어봄 표시와 지우기를 할 수 있다', async () => {
  mockWards.mockReturnValue([]);
  await show();
  expect(screen.getByText('김영수님이 담았어요')).toBeTruthy();
  expect(screen.getByText('물어봤어요')).toBeTruthy();
  expect(screen.getByText('지우기')).toBeTruthy();
});

test('보호자는 가족을 골라 더할 수만 있다', async () => {
  mockWards.mockReturnValue([{ userId: 'mom', displayName: '김순자', relation: 'child_of' }]);
  await show('mom');
  expect(screen.getByText('김순자님의 질문')).toBeTruthy();
  expect(screen.getByRole('radio', { name: '김순자' })).toBeChecked();
  expect(screen.queryByText('물어봤어요')).toBeNull();
  expect(screen.queryByText('지우기')).toBeNull();
});

test('급한 증상은 안내를 보이고 담지 못하게 한다', async () => {
  mockWards.mockReturnValue([]);
  await show();
  await fireEvent.changeText(screen.getByLabelText('궁금한 점'), '숨쉬기가 힘들어요');
  expect(screen.getByText(/119/)).toBeTruthy();
  expect(screen.getByRole('button', { name: '담기' })).toBeDisabled();
});

test('담은 사람 표시', () => {
  expect(authorLabel({ source: 'ai', authorId: null, authorName: '' }, 'me')).toBe(
    'AI가 제안했어요',
  );
  expect(authorLabel({ source: 'patient', authorId: 'me', authorName: '' }, 'me')).toBe(
    '내가 담았어요',
  );
  expect(authorLabel({ source: 'guardian', authorId: 'x', authorName: '' }, 'me')).toBe(
    '보호자가 담았어요',
  );
});

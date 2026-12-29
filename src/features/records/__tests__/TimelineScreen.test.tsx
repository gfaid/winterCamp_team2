import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TimelineItem } from '../api/timeline';
import { useTimeline } from '../hooks/useTimeline';
import { periodStart, searchPattern } from '../model/filters';
import { TimelineScreen } from '../screens/TimelineScreen';

const mockPush = jest.fn();
jest.mock('@/contracts', () => ({ useSession: () => ({ userId: 'me', loading: false }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../hooks/useTimeline');
jest.mock('@/lib/useRefreshOnFocus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const item: TimelineItem = {
  visitId: 'v1',
  date: '2026-03-20T01:00:00Z',
  status: 'done',
  hospitalName: '가온내과',
  department: '내과',
  firstSentence: '혈당이 조금 높아요.',
};

async function show(items: TimelineItem[], patientId?: string) {
  jest.mocked(useTimeline).mockReturnValue({
    owner: { data: { name: '김순자', hospitals: [] } },
    list: { data: items, error: null, refetch: jest.fn() },
  } as unknown as ReturnType<typeof useTimeline>);
  await render(<TimelineScreen patientId={patientId} />);
}

test('병원, 진료과, 첫 문장을 보이고 누르면 상세로 간다', async () => {
  await show([item]);
  expect(screen.getByText('가온내과 · 내과')).toBeTruthy();
  await fireEvent.press(screen.getByText('혈당이 조금 높아요.'));
  expect(mockPush).toHaveBeenCalledWith('/records/v1');
  expect(screen.queryByText('김순자님의 기록')).toBeNull();
});

test('다른 사람의 기록이면 누구의 기록인지 보인다', async () => {
  await show([], 'other');
  expect(screen.getByText('김순자님의 기록')).toBeTruthy();
  expect(screen.getByText('아직 기록이 없어요')).toBeTruthy();
});

test('정리 중인 진료는 상태를 알려 준다', async () => {
  await show([{ ...item, status: 'processing', firstSentence: null }]);
  expect(screen.getByText('내용을 정리하고 있어요')).toBeTruthy();
});

test('검색어의 특수 글자는 그대로 찾고, 기간을 계산한다', () => {
  expect(searchPattern(' 50%_ ')).toBe('%50\\%\\_%');
  expect(periodStart('all')).toBeNull();
  expect(periodStart('3months', new Date('2026-06-15T00:00:00Z'))).toContain('2026-03-15');
});

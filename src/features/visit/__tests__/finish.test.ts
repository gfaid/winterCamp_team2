import { finishVisit } from '../finish';

const mockFile = { exists: true, delete: jest.fn(), arrayBuffer: async () => new ArrayBuffer(44) };
jest.mock('../recorder', () => ({ recordingFile: () => mockFile }));
jest.mock('@/lib/callFunction', () => ({ callFunction: async () => ({}) }));

const mockStatus = { fails: false };
jest.mock('@/lib/supabase', () => ({
  supabase: {
    storage: { from: () => ({ upload: async () => ({ error: null }) }) },
    from: () => ({
      update: (values: { status?: string }) => ({
        eq: () => {
          const error = values.status && mockStatus.fails ? new Error('x') : null;
          return Object.assign(Promise.resolve({ error }), {
            select: async () => ({ data: [{ id: 'v1' }], error }),
          });
        },
      }),
    }),
  },
}));

const input = { visitId: 'v1', patientId: 'p1', manualNote: '' };

beforeEach(() => jest.clearAllMocks());

// 먼저 지우면, 진료로 돌아가 이어 녹음할 때 올려 둔 앞부분을 덮어쓴다.
test('종료 상태를 저장하지 못하면 녹음 파일을 지우지 않는다', async () => {
  mockStatus.fails = true;
  await expect(finishVisit(input)).rejects.toThrow();
  expect(mockFile.delete).not.toHaveBeenCalled();
});

test('업로드와 종료가 모두 되면 지운다', async () => {
  mockStatus.fails = false;
  await finishVisit(input);
  expect(mockFile.delete).toHaveBeenCalled();
});

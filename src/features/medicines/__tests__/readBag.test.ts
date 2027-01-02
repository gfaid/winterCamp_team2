import { Platform } from 'react-native';
import { recognizeText } from 'rn-mlkit-ocr';

// readBag은 불러올 때 어느 휴대폰인지 정하므로, 바꾼 뒤에 불러온다.
beforeAll(() => {
  Platform.OS = 'android';
});

test('안드로이드에서는 예시 대신 사진에서 읽은 약과 점수를 쓴다', async () => {
  const { readBag, readsPhoto } = jest.requireActual<typeof import('../readBag')>('../readBag');
  expect(readsPhoto).toBe(true);
  const frame = { x: 0, y: 0, width: 9, height: 9 };
  const lines = [{ text: '암로디핀정 7일분', confidence: 0.7, frame, elements: [] }];
  jest.mocked(recognizeText).mockResolvedValue({ text: '', blocks: [{ text: '', frame, lines }] });
  expect(await readBag('file:///a.jpg', 'clear', '2026-12-31')).toEqual({
    score: 0.7,
    draft: { dispensedOn: '', medicines: [{ name: '암로디핀정', ingredient: '', days: '7' }] },
    noMedicine: false,
  });
});

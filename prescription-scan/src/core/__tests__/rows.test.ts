import { groupRows, looksLikeMedicine, maskPrivate, rowsToSend } from '../rows';
import { page, samplePage } from '../samples';

test('칸이 나뉘어 읽혀도 한 행으로 묶는다', () => {
  const rows = groupRows(samplePage());
  expect(rows).toHaveLength(10);
  expect(rows[4]).toMatchObject({
    id: 4,
    text: '648500640 타이레놀정500mg 1 3 7 식후 30분',
    looksLikeMedicine: true,
  });
  expect(rows.filter((row) => row.looksLikeMedicine)).toHaveLength(5);
});

test('이름이 뭉개져도 표 안의 행은 센다', () => {
  const blurred = groupRows(samplePage({ 0: ['6485 타이레?', 0.2] }));
  expect(blurred.filter((row) => row.looksLikeMedicine)).toHaveLength(5);
  expect(looksLikeMedicine('6485 타이레? 1 3 7')).toBe(false);
});

test('조금 기울어도 행이 섞이지 않는다', () => {
  const tilted = samplePage();
  tilted.lines.forEach((line) => (line.box.y += line.box.x * 0.012));
  expect(groupRows(tilted).filter((row) => row.looksLikeMedicine)).toHaveLength(5);
});

test('행의 신뢰도는 가장 낮은 칸을 따른다', () => {
  expect(groupRows(samplePage({ 1: ['아모디?정5mg', 0.31] }))[5]?.confidence).toBe(0.31);
  const unknown = page([[['타이레놀정500mg', 0, 100]]]);
  unknown.lines.forEach((line) => (line.confidence = null));
  expect(groupRows(unknown)[0]?.confidence).toBeNull();
});

test.each([
  ['648500640 타이레놀8시간이알서방정', true],
  ['타이레놀정500mg 1 3 5', true],
  ['코푸시럽 20mL 3 5', true],
  ['아목시실린캡슐 1 3 5', true],
  ['무코스타정 1정 3회 5일분', true],
  ['처방 의약품의 명칭 1회 투약량 1일 투여횟수', false],
  ['1일 3회 1정 식후 30분', false],
  ['서울시 가상구 가상로 12 3층', false],
  ['발행일 2026 12 31', false],
  ['이하여백', false],
])('약이 적힌 행인지 고른다: %s', (text, expected) => {
  expect(looksLikeMedicine(text)).toBe(expected);
});

test('이름과 병원이 적힌 행은 보내지 않고, 번호는 가린다', () => {
  const sent = rowsToSend(groupRows(samplePage()));
  const text = JSON.stringify(sent);
  expect(text).not.toMatch(/홍길동|900101|가상내과|123-4567/);
  expect(sent.filter((row) => /\d{9}/.test(row.text))).toHaveLength(5);
  expect(maskPrivate('900101-1234567 010-1234-5678 a.b@example.com 648500640')).toBe(
    '[주민번호] [전화번호] [이메일] 648500640',
  );
});

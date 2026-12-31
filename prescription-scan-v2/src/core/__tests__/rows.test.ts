import { groupRows, looksLikeMedicine, maskPrivate, safeArea } from '../rows';
import { page, samplePage } from '../samples';
import type { OcrPage, Point, Quad } from '../types';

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

/** 사진 가운데를 중심으로 돌리고, keystone만큼 위아래 기울기를 다르게 한다. */
function photographed(degrees: number, keystone = 0) {
  const { width, height, lines } = samplePage();
  const base = Math.tan((degrees * Math.PI) / 180);
  return {
    width,
    height,
    lines: lines.map((line) => {
      const x = line.box.x + line.box.width / 2 - width / 2;
      const y = line.box.y + line.box.height / 2 - height / 2;
      const slope = base + (keystone * y) / height;
      return { ...line, slope, box: { ...line.box, y: line.box.y + slope * x } };
    }),
  };
}

test.each([
  [1.2, 0],
  [5, 0],
  [-5, 0],
  [2, 0.12],
  [-3, -0.12],
])('기울기 %s도, 원근 %s인 사진도 행을 바르게 묶는다', (degrees, keystone) => {
  const text = (page: ReturnType<typeof samplePage>) => groupRows(page).map((row) => row.text);
  expect(text(photographed(degrees, keystone))).toEqual(text(samplePage()));
});

test('기울기를 잘못 잰 줄은 따르지 않는다', () => {
  const tilted = photographed(3);
  tilted.lines[0]!.slope = 1.4;
  expect(groupRows(tilted).filter((row) => row.looksLikeMedicine)).toHaveLength(5);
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

test('번호를 가린다. 0으로 시작하는 보험 코드는 전화번호가 아니다', () => {
  expect(maskPrivate('900101-1234567 010-1234-5678 a.b@example.com 648500640 053100020')).toBe(
    '[주민번호] [전화번호] [이메일] 648500640 053100020',
  );
});

function contains(quad: Quad, { x, y }: Point): boolean {
  return quad.every((from, index) => {
    const to = quad[(index + 1) % 4]!;
    return (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x) >= 0;
  });
}

/** 가린 뒤에도 조금이라도 보이는 줄 */
function visible(read: OcrPage) {
  const area = safeArea(read, groupRows(read))!;
  return read.lines
    .filter(({ box, slope }) =>
      [0.02, 0.25, 0.5, 0.75, 0.98].some((across) =>
        [0.02, 0.5, 0.98].some((down) => {
          const point = {
            x: box.x + box.width * across,
            y: box.y + box.height * down + box.width * (across - 0.5) * (slope ?? 0),
          };
          return contains(area.keep, point) && !area.hide.some((quad) => contains(quad, point));
        }),
      ),
    )
    .map((line) => line.text);
}

const PRIVATE = /홍길동|900101|가상내과|123-4567|환자|가상약국/;

test.each([
  [0, 0],
  [5, 0],
  [-5, 0],
  [2, 0.12],
  [-3, -0.12],
])('기울기 %s도, 원근 %s에서도 약 표만 남는다', (degrees, keystone) => {
  const read = photographed(degrees, keystone);
  const area = safeArea(read, groupRows(read))!;
  expect(JSON.stringify(area.rows)).not.toMatch(PRIVATE);
  expect(area.rows.filter((row) => /\d{9}/.test(row.text))).toHaveLength(5);

  const shown = visible(read);
  expect(shown.join()).not.toMatch(PRIVATE);
  expect(shown.filter((text) => /\d{9}/.test(text))).toHaveLength(5);
  expect(shown.filter((text) => text === '식후 30분')).toHaveLength(5);
  expect(shown).toContain('처방 의약품의 명칭');
});

/** samplePage의 줄을 y로 옮긴 것. 새 줄을 끼울 때 쓴다. */
const line = (text: string, x: number, y: number, width: number) => ({
  text,
  confidence: 0.9,
  box: { x, y, width, height: 32 },
  slope: null,
});

test('표 제목을 읽지 못해도 바로 위의 개인정보는 남지 않는다', () => {
  const read = samplePage();
  read.lines = read.lines.filter(({ box }) => box.y < 255 || box.y > 300);
  // 이름표와 높이가 달라 따로 묶인 값
  read.lines.push(line('홍길동', 950, 222, 100));
  expect(visible(read).join()).not.toMatch(PRIVATE);
  expect(visible(read).filter((text) => /\d{9}/.test(text))).toHaveLength(5);
});

test('표 안에 끼어든 개인정보는 가리고 약은 남긴다', () => {
  const read = samplePage();
  read.lines.push(
    line('조제 약사 가상약국', 80, 350, 300),
    line('010-1234-5678', 80, 410, 200),
    line('의사 김가상', 1190, 440, 50),
  );
  // 약 두 개를 빼서 그 자리에 다른 행이 온 것처럼 만든다.
  read.lines = read.lines.filter(
    ({ box, text }) => !/643501130/.test(text) && !(box.y > 375 && box.y < 400),
  );
  const shown = visible(read).join();
  expect(shown).not.toMatch(/가상약국|010-1234|김가상/);
  expect(shown).toMatch(/타이레놀.*메트포르민/);
  const sent = JSON.stringify(safeArea(read, groupRows(read))!.rows);
  expect(sent).not.toMatch(/가상약국|010-1234|김가상/);
});

test('표 아래의 글자는 남기지 않는다', () => {
  const read = samplePage();
  read.lines.push(line('조제한 곳 가상약국', 80, 760, 300));
  expect(visible(read).join()).not.toMatch(PRIVATE);
});

test('약이 적힌 행이 없으면 아무것도 고르지 않는다', () => {
  const blank = page([[['영수증', 0, 100]], [['환자 홍길동', 0, 200]]]);
  expect(safeArea(blank, groupRows(blank))).toBeNull();
  const labelled = page([[['요양기관 123456789 가상내과의원', 0, 500]]]);
  expect(safeArea(labelled, groupRows(labelled))).toBeNull();
});

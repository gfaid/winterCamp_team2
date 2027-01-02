import { looksLikeName, maskPrivate, safeArea } from '../area';
import { bagPage, page, samplePage } from '../samples';
import type { OcrPage, Point, Quad } from '../types';

/** 사진 가운데를 중심으로 돌리고, keystone만큼 위아래 기울기를 다르게 한다. */
function photographed(degrees: number, keystone = 0, read = samplePage()) {
  const { width, height, lines } = read;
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
  ['648500640 타이레놀8시간이알서방정', true],
  ['*슈다페드정', true],
  ['코푸시럽', true],
  ['헤파린나트륨 5mg', true],
  ['[항히스타민제]', false],
  ['위장 장애가 심하면 상의하세요', false],
  ['다음 일정', false],
  ['1일 3회 3일분', false],
  ['사업자등록번호 123-45-67890', false],
])('약 이름으로 보이는 줄: %s', (text, expected) => {
  expect(looksLikeName(text)).toBe(expected);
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
  const area = safeArea(read)!;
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

const PRIVATE = /홍길동|900101|가상내과|123-4567|환자|가상약국|67890|가상구|김가상/;
const PHOTOS = [
  [0, 0],
  [5, 0],
  [-5, 0],
  [2, 0.12],
  [-3, -0.12],
] as const;

test.each(PHOTOS)('처방전: 기울기 %s도, 원근 %s에서도 약 표만 남는다', (degrees, keystone) => {
  const shown = visible(photographed(degrees, keystone));
  expect(shown.join()).not.toMatch(PRIVATE);
  expect(shown.filter((text) => /\d{9}/.test(text))).toHaveLength(5);
  expect(shown.filter((text) => text === '식후 30분')).toHaveLength(5);
  expect(shown).toContain('처방 의약품의 명칭');
});

const NAMES = ['슈다페드정', '코푸시럽', '타이레놀정500mg'];
/** 두 곳에 적힌 약 이름과 옆 칸의 횟수, 복약안내가 모두 보이는지 */
function expectMedicines(shown: string[]) {
  for (const name of NAMES) expect(shown.filter((text) => text === name)).toHaveLength(2);
  expect(shown.filter((text) => / 3 3$/.test(text))).toHaveLength(3);
  expect(shown.filter((text) => text.includes('상의하세요'))).toHaveLength(3);
}

describe.each(['right', 'left'] as const)('영수증이 %s에 있는 약봉투', (side) => {
  test.each(PHOTOS)('기울기 %s도, 원근 %s에서도 약만 남는다', (degrees, keystone) => {
    const read = photographed(degrees, keystone, bagPage(side));
    const shown = visible(read);
    expect(shown.join()).not.toMatch(PRIVATE);
    expectMedicines(shown);
    expect(safeArea(read)!.usage).toBe('1일3회 3일분 식후30분');
    expect(safeArea(read)!.texts.join()).not.toMatch(PRIVATE);
  });

  test('표 제목을 읽지 못해도 바로 위의 개인정보는 남지 않는다', () => {
    const read = bagPage(side);
    read.lines = read.lines.filter(({ text }) => !/^(약품명|복약안내)$/.test(text));
    expect(visible(read).join()).not.toMatch(PRIVATE);
    expectMedicines(visible(read));
  });

  test('흔히 잘못 읽히는 표 제목도 알아본다', () => {
    const read = bagPage(side);
    read.lines.forEach((line) => {
      line.text = line.text.replace(/^약품명$/, '악품명').replace(/^복약안내$/, '북악안내');
    });
    expect(visible(read)).toContain('악품명');
    expect(visible(read).join()).not.toMatch(PRIVATE);
  });
});

test('영수증이 있는데 그 안을 거의 읽지 못했으면 아무것도 보내지 않는다', () => {
  const read = bagPage();
  read.lines = read.lines.filter(({ text, box }) => box.x < 1180 || /영수증|합계|4,500/.test(text));
  expect(safeArea(read)).toBeNull();
});

test('영수증의 이름표를 덜 읽었거나 약 목록을 못 읽어도 못 읽은 이름이 남지 않는다', () => {
  const read = bagPage();
  read.lines = read.lines.filter(
    ({ text, box }) => box.x < 1180 || !/^(상호|성명|발행일|투약량|.*정|.*시럽|.*mg)/.test(text),
  );
  const shown = visible(read);
  expect(shown.join()).not.toMatch(PRIVATE);
  expect(shown).toContain('20 3 3');
  read.lines = read.lines.filter(({ text }) => !/ 3 3$/.test(text));
  expect(visible(read).join()).not.toMatch(PRIVATE);
});

test('옆으로 눕거나 뒤집힌 사진은 가릴 곳을 알 수 없어 보내지 않는다', () => {
  const read = bagPage();
  const turned = (count: number) => ({
    ...read,
    lines: read.lines.map((item, at) => (at < count ? { ...item, slope: null } : item)),
  });
  expect(safeArea(turned(read.lines.length))).toBeNull();
  // 몇 줄만 기울기를 못 쟀으면 그대로 읽는다.
  expect(safeArea(turned(3))).not.toBeNull();
});

/** 새 줄을 끼울 때 쓴다. */
const line = (text: string, x: number, y: number, width: number) => ({
  text,
  confidence: 0.9,
  box: { x, y, width, height: 32 },
  slope: 0,
});

test('처방전의 표 제목을 읽지 못해도 바로 위의 개인정보는 남지 않는다', () => {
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
  read.lines = read.lines.filter(
    ({ box, text }) => !/643501130/.test(text) && !(box.y > 375 && box.y < 400),
  );
  const shown = visible(read).join();
  expect(shown).not.toMatch(/가상약국|010-1234|김가상/);
  expect(shown).toMatch(/타이레놀.*메트포르민/);
});

test('처방전 위쪽 의료기관 칸의 "명칭"을 약 표의 제목으로 보지 않는다', () => {
  const read = samplePage();
  read.lines.push(line('명칭', 520, 205, 80), line('김가상', 1100, 224, 100));
  expect(visible(read).join()).not.toMatch(PRIVATE);
  expect(visible(read)).not.toContain('명칭');
});

test('처방전 아래쪽에 약 이름처럼 읽힌 줄이 있어도 표에서 끊는다', () => {
  const read = samplePage();
  read.lines.push(line('조제한곳의명정', 80, 760, 300), line('가상약국', 480, 760, 200));
  read.lines.push(line('QR', 900, 900, 200));
  expect(visible(read)).not.toContain('QR');
});

test('줄 끝의 이름표 옆에 따로 읽힌 번호도 가린다', () => {
  const read = bagPage();
  read.lines.push(line('궁금한 점은 전화로 복약상담', 40, 1000, 400), line('02', 480, 1004, 60));
  expect(visible(read)).not.toContain('02');
  expectMedicines(visible(read));
});

test('처방전의 표 아래는 남기지 않는다', () => {
  const read = samplePage();
  read.lines.push(line('조제한 곳 가상약국', 80, 760, 300));
  expect(visible(read).join()).not.toMatch(PRIVATE);
});

test('글자를 거의 읽지 못했거나 약도 표 제목도 없으면 아무것도 보내지 않는다', () => {
  expect(safeArea(page([[['슈다페드정', 0, 100]]]))).toBeNull();
  expect(
    safeArea(
      page([
        [['영수증', 0, 100]],
        [['환자 홍길동', 0, 200]],
        [['가상약국', 0, 200]],
        [['요양기관 123456789 가상내과의원', 0, 500]],
      ]),
    ),
  ).toBeNull();
});

test('영수증 칸의 위쪽이 잘려 금액과 주소만 남아도 가린다', () => {
  const read = bagPage('left');
  const top = Math.min(...read.lines.filter((l) => /정|시럽/.test(l.text)).map((l) => l.box.y));
  const shown = visible({
    ...read,
    lines: [
      ...read.lines.filter(({ box, text }) => box.x > 440 && !/환자|약국|의원|내과/.test(text)),
      line('11,300', 60, top, 90),
      line('26,650', 60, top + 40, 90),
      line('11.300', 60, top + 80, 90),
      line('11', 20, top + 110, 20),
      line('가상로 160', 20, top + 150, 160),
      line('(가상빌딩) 423호', 20, top + 190, 200),
    ],
  });
  expect(shown.join()).not.toMatch(/300|650|가상/);
  expect(shown).toContain('코푸시럽');
});

test('종이가 휘어 제목이 표보다 더 기울어도 제목 바로 위는 가린다', () => {
  const read = bagPage();
  const heading = read.lines.find(({ text }) => text === '복약안내')!;
  heading.slope = 0.08;
  const { x, y, width, height } = heading.box;
  const area = safeArea(read)!;
  const hidden = (at: number, up: number) =>
    !contains(area.keep, { x: at, y: up }) ||
    area.hide.some((quad) => contains(quad, { x: at, y: up }));
  expect(hidden(x + width, y)).toBe(true);
  expect(hidden(x + width / 2, y + height / 2)).toBe(false);
});

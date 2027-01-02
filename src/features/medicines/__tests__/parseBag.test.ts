// 글자는 가상으로 만든다. 칸의 위치는 실제 약봉투 한 장을 따른 것도 있다.
import type { ReadLine } from '@/features/records/scan/readLine';

import { parseBag } from '../parseBag';
import { PASS_SCORE } from '../readBag';

const line = (text: string, y: number, x = 0, score = 0.95): ReadLine => ({
  text,
  score,
  frame: { x, y, width: 100, height: 20 },
});

test('칸이 따로 읽힌 표에서 약과 일수를 찾고 개인정보는 가져오지 않는다', () => {
  const { draft, score } = parseBag([
    line('환자명 홍길동정', 0),
    line('생년월일 1950-01-02', 30),
    line('조제일자: 2026.12.30', 60),
    line('약품명', 90),
    line('투약량', 90, 200),
    line('횟수', 90, 300),
    line('일수', 90, 400),
    // 읽은 순서가 뒤섞여도 같은 높이끼리 묶는다.
    line('5', 122, 400),
    line('3', 121, 300),
    line('심바스타틴정20mg(심바스타틴)', 120),
    line('1', 119, 200),
    line('모르는캡슐', 150, 0, 0.85),
    line('1.00', 150, 200),
    line('2', 150, 300),
    line('7', 150, 400),
    line('가상약국 02-000-0000', 200),
    line('본인부담금액 3,000', 230, 0, 0.1),
  ]);
  expect(draft).toEqual({
    dispensedOn: '2026-12-30',
    medicines: [
      { name: '심바스타틴정20mg', ingredient: '심바스타틴', days: '5' },
      { name: '모르는캡슐', ingredient: '', days: '7' },
    ],
  });
  expect(score).toBe(0.85); // 쓰지 않은 줄(0.1)은 세지 않는다.
});

test('봉투에 한 번만 적힌 일수를 모든 약에 쓰고, 1일 3회는 일수로 보지 않는다', () => {
  const { draft } = parseBag([
    line('1일 3회 5일분', 0),
    line('타이레놀 500mg 1일 3회', 30),
    line('암로디핀정', 60),
  ]);
  expect(draft.medicines.map(({ name, days }) => [name, days])).toEqual([
    ['타이레놀', '5'],
    ['암로디핀정', '5'],
  ]);
});

test('애매하면 비워 둔다', () => {
  const { draft } = parseBag([
    line('2026-12-30', 0), // 무슨 날짜인지 모른다.
    line('암로디핀정 1 3 5', 30), // 어느 칸이 일수인지 모른다.
    line('3일분', 60),
    line('7일분', 90),
  ]);
  expect(draft).toEqual({
    dispensedOn: '',
    medicines: [{ name: '암로디핀정', ingredient: '', days: '' }],
  });
});

test('약을 못 찾거나 신뢰도 점수가 없으면 다시 찍게 0점을 준다', () => {
  expect(parseBag([line('영수증', 0)]).score).toBe(0);
  expect(parseBag([]).score).toBe(0);
  expect(parseBag([{ ...line('암로디핀정', 0), score: null }]).score).toBe(0);
});

test('ML Kit가 가상 약봉투 그림에서 실제로 읽은 값으로 약을 찾고, 기준을 넘는다', () => {
  const at = (
    text: string,
    score: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => ({
    text,
    score,
    frame: { x, y, width, height },
  });
  const { draft, score } = parseBag([
    at('약봉투 (가상)', 0.74, 63, 71, 374, 68),
    at('환자명: 홍길동', 0.74, 44, 208, 300, 46),
    at('조제일자: 2026-12-30', 0.84, 63, 314, 421, 39),
    at('약품명', 0.83, 270, 440, 112, 36),
    at('클래리시드정500mg', 0.79, 86, 540, 356, 38),
    at('타이레놀정 500mg', 0.82, 85, 635, 318, 45),
    at('가상약국 02-000-0000', 0.84, 63, 762, 433, 40),
    at('1', 0.62, 620, 542, 15, 28),
    at('1', 0.7, 621, 643, 16, 27),
    at('투약량', 0.83, 646, 440, 118, 38),
    at('2', 0.59, 836, 542, 18, 27),
    at('3', 0.92, 836, 642, 18, 29),
    at('횟수', 0.53, 856, 438, 73, 39),
    at('5', 0.96, 1000, 542, 19, 29),
    at('5', 0.96, 1000, 642, 18, 29),
    at('일수', 0.76, 1020, 440, 74, 36),
  ]);
  expect(draft).toEqual({
    dispensedOn: '2026-12-30',
    medicines: [
      { name: '클래리시드정500mg', ingredient: '', days: '5' },
      { name: '타이레놀정 500mg', ingredient: '', days: '5' },
    ],
  });
  expect(score).toBe(0.79);
  expect(score).toBeGreaterThanOrEqual(PASS_SCORE);
});

/** 왼쪽에 영수증, 오른쪽에 복약안내가 있는 실제 약봉투의 칸 위치. 사진이 조금 기울어 있다. */
const at = (text: string, x: number, y: number, width: number, height: number, score = 0.9) => ({
  text,
  score,
  frame: { x, y, width, height },
});
const receipt = [
  at('조제일자', 343, 181, 127, 27),
  at('총수납금액 현금영수증', 341, 325, 246, 33),
  at('4,000', 690, 330, 62, 20),
  at('사업장소재지', 335, 557, 230, 30),
  at('약품명', 394, 811, 66, 29),
  at('투약량 횟수 일수', 554, 818, 193, 32),
  at('코데밀정', 301, 840, 90, 28),
  at('1', 624, 855, 7, 17),
  at('록소디펜정', 300, 865, 110, 28),
  at('3', 683, 882, 8, 18),
  at('4', 742, 884, 8, 16),
  at('동구록시트로마이신정', 297, 916, 222, 34),
  at('5', 740, 935, 8, 18),
  at('시네츄라시럽', 294, 942, 134, 30),
  at('6', 738, 960, 10, 19),
];
const guide = [
  at('조제약 복약안내 (다음내방일 2020-11-29(일)', 1015, 100, 710, 51),
  at('조제 약사 김', 1492, 169, 221, 41),
  at('조제 일자 2020-11-26', 1494, 205, 277, 37),
  at('코데밀정', 959, 324, 94, 26),
  at('[진해거담제 & 기침감기약]', 1191, 328, 280, 31),
  at('1정씩3회3일분', 1548, 331, 128, 25),
  at('록소디펜정', 960, 410, 113, 25),
  at('[비스테로이드성 소염진통제]', 1191, 411, 300, 32),
  at('1정씩3회4일분', 1552, 414, 122, 25),
  at('신일엠정', 959, 497, 89, 22),
  at('흰색의 원형정제', 945, 521, 148, 26),
  at('변비약, 제산제', 1190, 527, 121, 20),
  at('동구록시트로마이신정[마크로라이드계 항생제]', 955, 580, 490, 34),
  at('1정씩2회5일분', 1555, 590, 121, 20),
  at('시네츄라시럽', 953, 670, 138, 26),
  at('[진해거담제 & 기침감기약]', 1188, 673, 286, 30),
];

test('영수증과 복약안내에 두 번 적힌 약을 하나로 합치고, 효능과 설명은 약으로 보지 않는다', () => {
  expect(parseBag([...receipt, ...guide]).draft).toEqual({
    dispensedOn: '2020-11-26',
    medicines: [
      { name: '코데밀정', ingredient: '', days: '3' },
      { name: '록소디펜정', ingredient: '', days: '4' },
      { name: '동구록시트로마이신정', ingredient: '', days: '5' },
      { name: '시네츄라시럽', ingredient: '', days: '6' },
      { name: '신일엠정', ingredient: '', days: '' }, // 일수를 읽지 못한 약은 비운다.
    ],
  });
});

test('두 곳에 적힌 일수가 다르면 비워 둔다', () => {
  const other = guide.map((one) =>
    one.text === '1정씩3회4일분' ? { ...one, text: '1정씩3회7일분' } : one,
  );
  const { draft } = parseBag([...receipt, ...other]);
  expect(draft.medicines.find(({ name }) => name === '록소디펜정')?.days).toBe('');
});

test('한 줄 가까이 기울어 어느 약의 일수인지 모르면 비워 둔다', () => {
  const { draft } = parseBag([
    at('약품명', 0, 0, 60, 20),
    at('일수', 500, 15, 40, 20),
    at('가나다정', 0, 30, 80, 20),
    at('라마바정', 0, 60, 80, 20),
    at('사아자정', 0, 90, 80, 20),
    at('3', 515, 50, 10, 20),
    at('5', 515, 80, 10, 20),
    at('7', 515, 110, 10, 20),
  ]);
  expect(draft.medicines.map(({ days }) => days)).toEqual(['', '', '']);
});

test('"회"를 못 읽어 숫자가 붙으면 일수로 쓰지 않는다', () => {
  const { draft } = parseBag([at('코데밀정', 0, 0, 90, 26), at('1정씩33일분', 500, 0, 120, 25)]);
  expect(draft.medicines[0]?.days).toBe('');
});

test('이름이 비슷한 다른 약은 합치지 않는다', () => {
  const { draft } = parseBag([
    at('이부프로펜정', 0, 0, 100, 26),
    at('덱시부프로펜정', 600, 0, 120, 26),
  ]);
  expect(draft.medicines).toHaveLength(2);
});

test('글자는 읽었지만 약 이름이 없으면 알린다', () => {
  expect(parseBag([line('영수증', 0)]).noMedicine).toBe(true);
  expect(parseBag([]).noMedicine).toBe(false);
});

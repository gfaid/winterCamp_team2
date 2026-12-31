// 가상의 약봉투로만 시험한다. 실제 약봉투 모양은 아직 확인하지 못했다.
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
  const at = (text: string, score: number, x: number, y: number, width: number, height: number) => ({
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

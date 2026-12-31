// 시험과 브라우저 확인에 쓰는 가상의 약봉투와 처방전. 실제 사람이나 병원이 아니다.
import type { FoundMedicine, OcrLine, OcrPage } from './types';

type Cell = [text: string, x: number, width: number, confidence?: number];

/** 칸을 나눠 적은 행을 글자 인식 결과처럼 만든다. */
export function page(rows: Cell[][]): OcrPage {
  return {
    width: 1240,
    height: 1754,
    lines: rows.flatMap((cells, row) =>
      cells.map(([text, x, width, confidence = 0.93], column) => ({
        text,
        confidence,
        box: { x, y: 80 + row * 60 + (column % 2) * 4, width, height: 32 },
        slope: null,
      })),
    ),
  };
}

const drug = (name: string, amount: string, times: string, days: string, confidence?: number) =>
  [
    [name, 80, 560, confidence],
    [amount, 700, 60],
    [times, 820, 40],
    [days, 940, 40],
    ['식후 30분', 1040, 140],
  ] satisfies Cell[];

const HEAD: Cell[][] = [
  [['처 방 전', 540, 160]],
  [
    ['환자 성명', 80, 140],
    ['홍길동', 260, 100],
    ['주민등록번호 900101-1234567', 480, 420],
  ],
  [
    ['의료기관 가상내과의원', 80, 360],
    ['전화 02-123-4567', 640, 260],
  ],
  [
    ['처방 의약품의 명칭', 80, 300],
    ['1회 투약량', 680, 120],
    ['1일 투여횟수', 820, 120],
    ['총 투약일수', 950, 120],
    ['용법', 1080, 60],
  ],
];
const TAIL: Cell[][] = [[['이하여백', 540, 120]]];

/** 약 5개. 이름을 바꿔 흐린 처방전도 만든다. */
export function samplePage(replace: Record<number, [name: string, confidence: number]> = {}) {
  const names = [
    '648500640 타이레놀정500mg',
    '643501130 아모디핀정5mg',
    '670601560 메트포르민정500mg',
    '645100270 로수바스타틴정10mg',
    '641900310 에스오메프라졸캡슐20mg',
  ];
  const times = ['3', '1', '2', '1', '1'];
  return page([
    ...HEAD,
    ...names.map((name, index) => {
      const [text, confidence] = replace[index] ?? [name];
      return drug(text, '1', times[index] ?? '1', '7', confidence);
    }),
    ...TAIL,
  ]);
}

/** 약봉투. 높이가 제각각이라 줄마다 자리를 적는다. side는 영수증 칸이 있는 쪽 */
export function bagPage(side: 'left' | 'right' = 'right'): OcrPage {
  const [table, receipt] = side === 'right' ? [0, 1180] : [440, 0];
  const line = (text: string, x: number, y: number, width: number, height = 26): OcrLine => ({
    text,
    confidence: 0.8,
    box: { x, y, width, height },
    slope: null,
  });
  const drug = (name: string, look: string, use: string, y: number) => [
    line(name, table + 40, y, 320),
    line(look, table + 40, y + 36, 180, 20),
    line(use, table + 520, y, 420, 22),
    line('증상이 심하면 의사와 상의하세요.', table + 520, y + 36, 400, 22),
  ];
  const paid = (label: string, value: string, y: number) => [
    line(label, receipt + 20, y, 130, 22),
    line(value, receipt + 240, y, 140, 22),
  ];
  const again = (name: string, amounts: string, y: number) => [
    line(name, receipt + 20, y, 220, 20),
    line(amounts, receipt + 290, y, 90, 20),
  ];
  return {
    width: 1600,
    height: 1100,
    lines: [
      line('조제약 (복약안내)', table + 400, 30, 300, 44),
      line('환자정보 홍길동(만41세/여)', table + 40, 110, 360),
      line('가상약국 02-123-4567', table + 620, 110, 320),
      line('복용법 1일 3회 3일분 식후 30분', table + 40, 160, 420),
      line('약품명', table + 90, 230, 90),
      line('복약안내', table + 560, 230, 120),
      ...drug('슈다페드정', '흰색의 원형 정제', '코막힘을 줄이는 약입니다.', 300),
      ...drug('코푸시럽', '갈색의 시럽', '기침을 줄이는 약입니다.', 420),
      ...drug('타이레놀정500mg', '흰색의 장방형 정제', '열을 내리는 약입니다.', 540),
      line('홍길동 님의 건강을 기원합니다', table + 40, 900, 420),
      line('약제비 계산서 영수증', receipt + 60, 40, 260),
      ...paid('환자성명', '홍길동', 110),
      ...paid('본인부담금', '4,500', 200),
      ...paid('합계', '4,500', 260),
      ...paid('사업자등록번호', '123-45-67890', 320),
      ...paid('사업장소재지', '가상시 가상구', 380),
      ...paid('상호', '가상약국', 440),
      ...paid('성명', '김가상', 500),
      ...paid('발행일', '2026-12-31', 560),
      line('투약량 횟수 일수', receipt + 230, 660, 160, 20),
      ...again('슈다페드정', '1 3 3', 700),
      ...again('코푸시럽', '20 3 3', 740),
      ...again('타이레놀정500mg', '1 3 3', 780),
    ],
  };
}

export const found = (name: string, more: Partial<FoundMedicine> = {}): FoundMedicine => ({
  name,
  dosage: '1정',
  timesPerDay: 1,
  days: 7,
  instruction: '식후 30분',
  uncertain: false,
  ...more,
});

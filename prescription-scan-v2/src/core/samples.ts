// 시험과 브라우저 확인에 쓰는 가상의 처방전. 실제 사람이나 병원이 아니다.
import type { FoundMedicine, OcrPage } from './types';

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

export const found = (
  name: string,
  rowIds: number[],
  more: Partial<FoundMedicine> = {},
): FoundMedicine => ({
  name,
  dosage: '1정',
  timesPerDay: 1,
  days: 7,
  instruction: '식후 30분',
  rowIds,
  uncertain: false,
  ...more,
});

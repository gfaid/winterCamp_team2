import {
  filterRecords,
  NO_FILTERS,
  type RecordItem,
  searchMedicines,
  searchTests,
  searchVisits,
} from '@b/records/records';

const { answerFromRecords } = jest.requireActual('../server/askRecords');

const record = (patch: Partial<RecordItem>): RecordItem => ({
  visitId: 'v1',
  date: '2026-12-15T01:00:00Z',
  status: 'done',
  hospitalId: 'h1',
  hospitalName: '가온내과',
  department: '내과',
  hasRecording: false,
  sentences: ['피검사에서 혈당이 조금 높게 나왔어요.'],
  notes: ['목이 자주 마름'],
  tests: ['혈당 검사'],
  medications: [
    { name: '암로디핀', dosage: '한 알', instruction: '아침 식사 후', confirmed: true },
  ],
  ...patch,
});
const other = record({
  visitId: 'v2',
  hospitalId: 'h2',
  hospitalName: '나래정형외과',
  department: '정형외과',
  sentences: ['무릎이 아파서 엑스레이를 찍었어요.'],
  notes: [],
  tests: ['무릎 엑스레이'],
  medications: [],
});

describe('기록 찾기', () => {
  it('병원, 문장, 증상, 약에서 찾고 낱말이 모두 맞아야 한다', () => {
    const ids = (search: string) => searchVisits([record({}), other], search).map((r) => r.visitId);
    expect(ids('')).toEqual(['v1', 'v2']);
    expect(ids('마름')).toEqual(['v1']);
    expect(ids('암로디핀')).toEqual(['v1']);
    expect(ids('무릎 나래')).toEqual(['v2']);
    expect(ids('무릎 가온')).toEqual([]);
  });

  it('검사와 약을 따로 모은다', () => {
    expect(searchTests([record({}), other], '무릎').map((x) => x.test)).toEqual(['무릎 엑스레이']);
    expect(searchMedicines([record({}), other], '').map((x) => x.medicine.name)).toEqual([
      '암로디핀',
    ]);
  });

  it('병원과 진료과로 거른다', () => {
    expect(filterRecords([record({}), other], { ...NO_FILTERS, hospitalId: 'h2' })).toEqual([
      other,
    ]);
    expect(filterRecords([record({}), other], { ...NO_FILTERS, department: '내과' })).toHaveLength(
      1,
    );
  });
});

describe('기록에 물어보기의 예시 답', () => {
  const visit = {
    id: 'v1',
    date: '2026-12-15T01:00:00Z',
    hospital: '가온내과',
    next: '2026-12-29',
    next_confirmed: false,
    symptoms: [],
    findings: [],
    tests: ['혈당 검사'],
    precautions: [],
    lifestyle: ['단 음료 줄이기'],
    sentences: ['혈압약은 아침에 드시던 대로 드시라고 하셨어요.'],
    medications: [{ name: '암로디핀', dosage: '한 알', instruction: '', confirmed: false }],
  };

  it('기록에 있는 말만 옮기고 확인 안 된 것은 표시한다', () => {
    const { answer, sources, askDoctor } = answerFromRecords('약은 어떻게 먹나요?', [visit]);
    expect(answer).toBe('기록에 이렇게 적혀 있어요.');
    expect(sources[0].texts).toEqual(['암로디핀, 한 알 (확인 안 됨)', visit.sentences[0]]);
    expect(askDoctor).toBe(false);
    expect(answerFromRecords('다음 진료는 언제예요?', [visit]).sources[0].texts[0]).toBe(
      '다음 진료일: 12월 29일 (확인 안 됨)',
    );
  });

  it.each([
    '혈압약 끊어도 되나요?',
    '약을 안 먹어도 되나요?',
    '진통제랑 같이 먹어도 돼요?',
    '제가 무슨 병이에요?',
    '많이 심각한가요?',
  ])('%s → 스스로 판단하지 않는다', (question) => {
    const { answer, askDoctor } = answerFromRecords(question, [visit]);
    expect(answer).toMatch(/의사나 약사에게/);
    expect(askDoctor).toBe(true);
  });

  it('없는 내용은 없다고 한다', () => {
    expect(answerFromRecords('허리는 어때요?', [visit])).toMatchObject({
      sources: [],
      askDoctor: true,
    });
  });
});

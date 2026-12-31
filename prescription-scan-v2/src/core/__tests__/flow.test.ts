import { type FlowDeps, PrescriptionFlow } from '../flow';
import { found, page, samplePage } from '../samples';
import type { DrugCheck, FoundMedicine, MaskedImage, OcrPage, Prescription } from '../types';
import type { Correction } from '../verify';

const NAMES = [
  '타이레놀정500mg',
  '아모디핀정5mg',
  '메트포르민정500mg',
  '로수바스타틴정10mg',
  '에스오메프라졸캡슐20mg',
];
const all = () => NAMES.map((name, index) => found(name, [index + 4]));
const fix = (name: string, more: Partial<Correction> = {}): Correction => ({
  name,
  dosage: '1정',
  timesPerDay: 1,
  days: 7,
  removed: false,
  ...more,
});

function setup(
  answers: (FoundMedicine[] | Error)[],
  options: {
    pages?: (OcrPage | null)[];
    missing?: string[];
    checking?: boolean;
    maskFails?: boolean;
  } = {},
) {
  const saved: Prescription[] = [];
  const pages = [...(options.pages ?? [])];
  const asked: string[][] = [];
  const steps: string[] = [];
  const sent: { text: string; image: MaskedImage }[] = [];
  const discard = jest.fn(() => {
    steps.push('discard');
    return Promise.resolve();
  });
  const deps: FlowDeps = {
    scanner: {
      scan: () =>
        Promise.resolve(pages[0] === null ? (pages.shift(), null) : { uri: 'file:///a.jpg' }),
      read: () => Promise.resolve(pages.shift() ?? samplePage()),
      mask: () => {
        steps.push('mask');
        return options.maskFails
          ? Promise.reject(new Error('mask'))
          : Promise.resolve({ mediaType: 'image/jpeg', data: 'MASKED' });
      },
      discard,
    },
    analyzer: {
      analyze: (rows, image) => {
        steps.push('analyze');
        sent.push({ text: JSON.stringify(rows), image });
        const answer = answers.shift() ?? [];
        return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
      },
    },
    directory: {
      check: (names) => {
        asked.push(names);
        return Promise.resolve(
          names.map((name): DrugCheck => {
            if (!options.checking) return 'not_checked';
            return options.missing?.includes(name) ? 'not_found' : 'matched';
          }),
        );
      },
    },
    store: {
      add: (value) => {
        const prescription: Prescription = {
          ...value,
          id: `p${saved.length + 1}`,
          createdAt: '2026-12-31T00:00:00Z',
          medicines: value.medicines.map((medicine, index) => ({ ...medicine, id: `m${index}` })),
        };
        saved.push(prescription);
        return Promise.resolve(prescription);
      },
      list: () => Promise.resolve(saved),
      get: () => Promise.resolve(null),
      linkVisit: () => Promise.resolve(),
      updateMedicine: () => Promise.resolve(),
      remove: () => Promise.resolve(),
    },
  };
  return { flow: new PrescriptionFlow(deps, 'visit-1'), saved, asked, discard, steps, sent };
}

test('오류가 없으면 바로 저장하고, 모두 "확인 안 됨"으로 남긴다', async () => {
  const { flow, saved, discard } = setup([all()]);
  await flow.capture();
  expect(flow.getState()).toMatchObject({ step: 'saved', unrecognized: [] });
  expect(saved[0]?.visitId).toBe('visit-1');
  expect(saved[0]?.medicines.map((medicine) => medicine.name)).toEqual(NAMES);
  expect(saved[0]?.medicines.every((m) => !m.confirmed && m.check === 'not_checked')).toBe(true);
  expect(discard).toHaveBeenCalledTimes(1);
});

test('5개 중 1개를 놓치면 정정을 부탁하고, 고치면 저장한다', async () => {
  const { flow, saved } = setup([all().filter((_, index) => index !== 1)]);
  await flow.capture();
  const state = flow.getState();
  if (state.step !== 'correct') throw new Error(state.step);
  expect(state.medicines).toHaveLength(5);
  expect(state.medicines[1]).toMatchObject({ problem: 'missed', name: '' });
  expect(state.medicines[1]?.sourceText).toContain('아모디핀정5mg');

  await flow.correct(state.medicines, { 'missed-5': fix('아모디핀정5mg') });
  expect(flow.getState()).toMatchObject({ step: 'saved', unrecognized: [] });
  expect(saved[0]?.medicines.map((medicine) => medicine.name)).toEqual(NAMES);
});

test('다 찾았으면 이름과 숫자 칸이 따로 읽혔거나 행 번호가 없어도 묻지 않고 저장한다', async () => {
  const split = page([
    [
      ['처방 의약품의 명칭', 40, 300],
      ['1회 투약량 1일 투여횟수', 600, 300],
    ],
    [['648500640 타이레놀정500mg', 40, 400]],
    [['1.00 3 5 식후 30분', 600, 300]],
    [['643501130 아모디핀정5mg 1 1 30', 40, 600]],
  ]);
  const answer = [found('타이레놀정500mg', [1]), found('아모디핀정5mg', [])];
  const { flow, saved } = setup([answer], { pages: [split] });
  await flow.capture();
  expect(flow.getState().step).toBe('saved');
  expect(saved[0]?.medicines).toHaveLength(2);
});

test('같은 약이 두 행에 적혔는데 하나만 찾았으면 나머지를 묻는다', async () => {
  const twice = page([
    [['648500640 타이레놀정500mg 1 3 5', 40, 600]],
    [['648500640 타이레놀정500mg 1 1 7', 40, 600]],
    [['643501130 아모디핀정5mg 1 1 30', 40, 600]],
    [['670601560 메트포르민정500mg 1 2 30', 40, 600]],
  ]);
  const answer = ['타이레놀정500mg', '아모디핀정5mg', '메트포르민정500mg'].map((name) =>
    found(name, []),
  );
  const { flow } = setup([answer], { pages: [twice] });
  await flow.capture();
  expect(flow.getState().step).toBe('correct');
});

test('5개 중 2개가 틀리면 다시 찍고, 두 번째에도 많으면 정정으로 간다', async () => {
  const bad = () => all().map((m, index) => ({ ...m, uncertain: index < 2 }));
  const { flow } = setup([bad(), bad()]);
  await flow.capture();
  expect(flow.getState()).toEqual({ step: 'retake', total: 5, errors: 2 });
  await flow.capture();
  expect(flow.getState().step).toBe('correct');
});

test('이름은 사진에서 읽으므로 휴대폰의 인식률이 낮다고 묻지 않는다', async () => {
  const { flow } = setup([all()], { pages: [samplePage({ 1: ['643501130 아모디핀정5mg', 0.3] })] });
  await flow.capture();
  expect(flow.getState().step).toBe('saved');
});

test('휴대폰이 읽지 못한 약은 받은 순서대로 뒤에 두고 확인을 부탁한다', async () => {
  const { flow } = setup([
    [
      found('사진에만1', [], { uncertain: true }),
      ...all().reverse(),
      found('사진에만2', [], { uncertain: true }),
    ],
  ]);
  await flow.capture();
  const state = flow.getState();
  if (state.step !== 'correct') throw new Error(state.step);
  expect(state.medicines.map((medicine) => medicine.name)).toEqual([
    ...NAMES,
    '사진에만1',
    '사진에만2',
  ]);
  expect(state.medicines.at(-1)).toMatchObject({ problem: 'unclear', sourceText: '' });
});

test('가린 사진과 표 안의 글자만 보내고, 보내기 전에 원본을 지운다', async () => {
  const { flow, steps, sent } = setup([all()]);
  await flow.capture();
  expect(steps).toEqual(['mask', 'discard', 'analyze']);
  expect(sent[0]?.image).toEqual({ mediaType: 'image/jpeg', data: 'MASKED' });
  expect(sent[0]?.text).toContain('타이레놀정500mg');
  expect(sent[0]?.text).not.toMatch(/홍길동|900101|가상내과|123-4567/);
});

test('가리지 못하면 아무것도 보내지 않고 원본을 지운다', async () => {
  const { flow, steps } = setup([all()], { maskFails: true });
  await flow.capture();
  expect(flow.getState().step).toBe('failed');
  expect(steps).toEqual(['mask', 'discard']);
});

test('DB 대조는 두 번까지만 한다. 그래도 없으면 미확인으로 저장한다', async () => {
  const { flow, saved, asked } = setup([all()], {
    checking: true,
    missing: ['아모디핀정5mg', '아모디팡정'],
  });
  await flow.capture();
  const state = flow.getState();
  if (state.step !== 'correct') throw new Error(state.step);
  expect(state.medicines[1]?.problem).toBe('not_found');

  await flow.correct(state.medicines, { 'found-1': fix('아모디팡정') });
  expect(asked).toEqual([NAMES, ['아모디팡정']]);
  expect(flow.getState()).toMatchObject({ step: 'saved', unrecognized: ['아모디팡정'] });
  expect(saved[0]?.medicines.map((medicine) => medicine.check)).toEqual([
    'matched',
    'not_found',
    'matched',
    'matched',
    'matched',
  ]);
});

test('이름을 비워 두면 원문을 남기고 미확인으로 저장한다', async () => {
  const { flow, saved } = setup([all().slice(1)]);
  await flow.capture();
  const state = flow.getState();
  if (state.step !== 'correct') throw new Error(state.step);
  await flow.correct(state.medicines, { 'missed-4': fix('  ') });
  expect(saved[0]?.medicines[0]).toMatchObject({ check: 'not_found' });
  expect(saved[0]?.medicines[0]?.name).toContain('타이레놀정500mg');
});

test('약이 아닌 행은 빼고 저장한다', async () => {
  const { flow, saved } = setup([all().slice(1)]);
  await flow.capture();
  const state = flow.getState();
  if (state.step !== 'correct') throw new Error(state.step);
  await flow.correct(state.medicines, { 'missed-4': fix('', { removed: true }) });
  expect(saved[0]?.medicines).toHaveLength(4);
});

test('약을 하나도 찾지 못하면 다시 찍고, 두 번째에는 저장하지 않고 끝낸다', async () => {
  const blank = page([[['영수증', 0, 100]]]);
  const { flow, saved, steps } = setup([], { pages: [blank, blank] });
  await flow.capture();
  expect(flow.getState()).toEqual({ step: 'retake', total: 0, errors: 0 });
  await flow.capture();
  expect(flow.getState()).toEqual({ step: 'nothing' });
  expect(steps).toEqual(['discard', 'discard']);
  expect(saved).toHaveLength(0);
});

test('촬영을 닫으면 횟수로 세지 않는다', async () => {
  const bad = () => all().map((m) => ({ ...m, uncertain: true }));
  const { flow } = setup([bad(), bad()], { pages: [null, samplePage(), null, samplePage()] });
  await flow.capture();
  expect(flow.getState()).toEqual({ step: 'ready' });
  await flow.capture();
  await flow.capture();
  expect(flow.getState()).toMatchObject({ step: 'retake' });
  await flow.capture();
  expect(flow.getState().step).toBe('correct');
});

test('분석이 실패하면 다시 찍지 않고 분석부터 다시 한다', async () => {
  const { flow, discard } = setup([new Error('network'), all()]);
  await flow.capture();
  expect(flow.getState().step).toBe('failed');
  await flow.retry();
  expect(flow.getState().step).toBe('saved');
  expect(discard).toHaveBeenCalledTimes(1);
});

test('화면을 떠난 뒤에 온 답은 저장하지 않는다', async () => {
  const { flow, saved } = setup([all()]);
  const running = flow.capture();
  flow.stop();
  await running;
  expect(saved).toHaveLength(0);
});

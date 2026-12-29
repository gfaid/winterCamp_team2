import { addQuestions, askDelay, createAskScheduler, emptyBoard, resolveQuestion } from '../questionBoard';
import { collectUtterances, type Token } from '../soniox';
import { pcmBytesInWav, toFileMs } from '../timeline';

const q = (id: string, source: 'ai' | 'patient' | 'guardian' = 'ai', text = `질문 ${id}`) => ({
  id,
  text,
  source,
});
const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe('질문 표시', () => {
  test('최대 3개, 사람이 담은 질문 먼저', () => {
    const board = addQuestions(emptyBoard, [q('a1'), q('a2'), q('p1', 'patient'), q('g1', 'guardian')]);
    expect(ids(board.visible)).toEqual(['p1', 'g1', 'a1']);
    expect(ids(board.waiting)).toEqual(['a2']);
  });

  test('읽는 중에는 바뀌지 않고, 나중에 온 사람 질문이 대기 중 AI 질문보다 먼저 채워진다', () => {
    let board = addQuestions(emptyBoard, [q('a1'), q('a2'), q('a3'), q('a4')]);
    board = addQuestions(board, [q('g1', 'guardian')]);
    expect(ids(board.visible)).toEqual(['a1', 'a2', 'a3']);
    board = resolveQuestion(board, 'a2');
    expect(ids(board.visible)).toEqual(['a1', 'g1', 'a3']);
  });

  test('같은 ID나 같은 말은 다시 넣지 않는다 (지운 것 포함)', () => {
    let board = addQuestions(emptyBoard, [q('a1', 'ai', '약은 언제 먹나요?')]);
    board = resolveQuestion(board, 'a1');
    board = addQuestions(board, [q('a1'), q('a2', 'ai', '약은  언제 먹나요')]);
    expect(board.visible).toEqual([]);
  });

  test('8초 간격, 요청 중에는 겹쳐 보내지 않는다', () => {
    expect(askDelay(10_000, null, false)).toBe(0);
    expect(askDelay(10_000, 5_000, false)).toBe(3_000);
    expect(askDelay(20_000, 5_000, false)).toBe(0);
    expect(askDelay(20_000, 5_000, true)).toBeNull();
  });

  test('요청 중에 끝난 발화는 8초 뒤에 한 번 더 묻는다', async () => {
    jest.useFakeTimers();
    let release = () => {};
    const run = jest.fn(() => new Promise<void>((resolve) => (release = resolve)));
    const scheduler = createAskScheduler(run);
    scheduler.request();
    scheduler.request();
    scheduler.request();
    expect(run).toHaveBeenCalledTimes(1);
    release();
    await jest.advanceTimersByTimeAsync(7_999);
    expect(run).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    scheduler.stop();
    jest.useRealTimers();
  });
});

describe('재연결 시간 보정', () => {
  test('연결에 처음 보낸 위치를 더한다', () => {
    expect(toFileMs(1000, 0)).toBe(1000);
    expect(toFileMs(500, 320_000)).toBe(10_500);
  });
  test('WAV 헤더를 뺀 크기', () => {
    expect(pcmBytesInWav(44 + 32_000)).toBe(32_000);
    expect(pcmBytesInWav(0)).toBe(0);
  });
});

describe('문장 묶기', () => {
  const t = (text: string, speaker: string, end: number): Token => ({
    text,
    speaker,
    is_final: true,
    start_ms: end - 100,
    end_ms: end,
  });
  test('화자가 바뀌면 나누고 <end>에서 닫는다', () => {
    const result = collectUtterances(null, [
      t('어디 ', '1', 100),
      t('아프세요', '1', 200),
      t('배요', '2', 900),
      { text: '<end>', is_final: true },
    ]);
    expect(result.done.map((u) => [u.speaker, u.text, u.endMs])).toEqual([
      ['1', '어디 아프세요', 200],
      ['2', '배요', 900],
    ]);
    expect(result.endpoint).toBe(true);
  });
  test('확정 전 토큰은 저장하지 않는다', () => {
    expect(collectUtterances(null, [{ text: '음', is_final: false }]).open).toBeNull();
  });
});

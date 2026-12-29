/** 화면에 보일 질문을 정한다. 최대 3개, 사람이 담은 질문 먼저, 읽는 중에는 자리가 바뀌지 않는다. */
export const MAX_VISIBLE = 3;
export const MIN_ASK_INTERVAL_MS = 8000;

export type BoardQuestion = {
  id: string;
  text: string;
  source: 'ai' | 'patient' | 'guardian';
  evidenceLabel?: string | null;
};

export type Board = {
  visible: BoardQuestion[];
  waiting: BoardQuestion[];
  seenIds: string[];
  seenTexts: string[];
};

export const emptyBoard: Board = { visible: [], waiting: [], seenIds: [], seenTexts: [] };

const normalize = (text: string) => text.replace(/[\s.,?!~'"]/g, '').toLowerCase();

export function addQuestions(board: Board, incoming: BoardQuestion[]): Board {
  const seenIds = new Set(board.seenIds);
  const seenTexts = new Set(board.seenTexts);
  const fresh = incoming.filter((q) => {
    const key = normalize(q.text);
    if (!key || seenIds.has(q.id) || seenTexts.has(key)) return false;
    seenIds.add(q.id);
    seenTexts.add(key);
    return true;
  });
  if (fresh.length === 0) return board;
  const all = [...board.waiting, ...fresh];
  const waiting = [...all.filter((q) => q.source !== 'ai'), ...all.filter((q) => q.source === 'ai')];
  const visible = [...board.visible];
  while (visible.length < MAX_VISIBLE && waiting.length > 0) visible.push(waiting.shift()!);
  return { visible, waiting, seenIds: [...seenIds], seenTexts: [...seenTexts] };
}

/** "물어봤어요"나 "넘기기". 빈 자리에 다음 질문을 그대로 채운다. */
export function resolveQuestion(board: Board, id: string): Board {
  const index = board.visible.findIndex((q) => q.id === id);
  if (index < 0) return { ...board, waiting: board.waiting.filter((q) => q.id !== id) };
  const [next, ...waiting] = board.waiting;
  const visible = [...board.visible];
  if (next) visible[index] = next;
  else visible.splice(index, 1);
  return { ...board, visible, waiting };
}

/** 다음 질문 생성까지 기다려야 하는 시간(ms). 요청 중이면 null. */
export function askDelay(now: number, lastAskedAt: number | null, inFlight: boolean): number | null {
  if (inFlight) return null;
  if (lastAskedAt === null) return 0;
  return Math.max(0, lastAskedAt + MIN_ASK_INTERVAL_MS - now);
}

/** 발화가 끝날 때마다 request()를 부른다. 8초 간격을 두고, 겹쳐 보내지 않는다. */
export function createAskScheduler(run: () => Promise<void>) {
  let lastAskedAt: number | null = null;
  let inFlight = false;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const fire = async () => {
    timer = null;
    inFlight = true;
    lastAskedAt = Date.now();
    try {
      await run();
    } catch {
      // 실패해도 다음 발화에서 다시 시도한다.
    } finally {
      inFlight = false;
      if (again) {
        again = false;
        request();
      }
    }
  };

  const request = () => {
    if (stopped || timer) return;
    const delay = askDelay(Date.now(), lastAskedAt, inFlight);
    if (delay === null) again = true;
    else if (delay === 0) void fire();
    else timer = setTimeout(() => void fire(), delay);
  };

  return {
    request,
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}

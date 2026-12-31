// 받아쓰기 서비스(Soniox)에 이어지는 연결만 가로채, 가상 진료 대화를 한 줄씩 받아쓴 것처럼 들려준다.
import fixture from '../../supabase/functions/summarize-visit/fixtures/01-blood-sugar.json';

const HOST = 'stt-rt.soniox.com';
const FIRST_LINE_MS = 1200;
const LINE_MS = 2600;
const SPEAKER = { doctor: '1', patient: '2' };
const LINES = fixture.segments;

/** 진료마다 몇 줄까지 들었는지. 새로고침해도 이어진다. */
const key = (visitId) => `practice:${visitId}`;
const heardLines = (visitId) => Number(sessionStorage.getItem(key(visitId)) ?? 0);

globalThis.__practice = {
  heardMs: (visitId) => LINES[heardLines(visitId) - 1]?.end_ms ?? 0,
  forget: (visitId) => sessionStorage.removeItem(key(visitId)),
};

class PracticeSocket extends EventTarget {
  readyState = 0;
  constructor(visitId) {
    super();
    this.visitId = visitId;
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      this.fire(new Event('open'));
      this.next(FIRST_LINE_MS);
    }, 50);
  }
  fire(event) {
    this[`on${event.type}`]?.(event);
    this.dispatchEvent(event);
  }
  receive(data) {
    if (this.readyState !== 1) return;
    this.fire(new MessageEvent('message', { data: JSON.stringify(data) }));
  }
  next(delay) {
    this.timer = setTimeout(() => {
      const index = heardLines(this.visitId);
      const line = LINES[index];
      if (!line) return;
      sessionStorage.setItem(key(this.visitId), String(index + 1));
      const { text, start_ms, end_ms } = line;
      const speaker = SPEAKER[line.speaker];
      this.receive({
        tokens: [
          { text, start_ms, end_ms, is_final: true, speaker },
          { text: '<end>', is_final: true },
        ],
      });
      this.next(LINE_MS);
    }, delay);
  }
  send(data) {
    if (data !== '') return;
    this.receive({ tokens: [{ text: '<fin>', is_final: true }], finished: true });
    this.close();
  }
  close(code = 1000, reason = '') {
    if (this.readyState === 3) return;
    this.readyState = 3;
    clearTimeout(this.timer);
    setTimeout(() => this.fire(new CloseEvent('close', { code, reason, wasClean: true })), 0);
  }
}

export function installPractice() {
  globalThis.WebSocket = new Proxy(globalThis.WebSocket, {
    construct(Original, [url, protocols]) {
      if (new URL(url, window.location.href).host !== HOST) return new Original(url, protocols);
      // 서버(server/practiceStt.ts)가 준 열쇠에 진료 번호가 들어 있다.
      return new PracticeSocket(protocols[1].replace('practice-', ''));
    },
  });
}

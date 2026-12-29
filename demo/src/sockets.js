// 앱이 여는 두 가지 연결(Supabase Realtime, Soniox 받아쓰기)을 흉내 낸다.
import { asCaller, onChange } from './db';
import { LINES } from './scenario';
import { claimsOf } from './server';

const FIRST_LINE_MS = 1200;
const LINE_MS = 2600;

/** 녹음을 껐다 켜도 같은 진료면 이어서 들려준다. */
let visit = null;
export function startVisit(visitId) {
  if (visit?.id !== visitId) visit = { id: visitId, line: 0 };
}

class DemoSocket extends EventTarget {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  readyState = 0;
  bufferedAmount = 0;
  protocol = '';
  binaryType = 'arraybuffer';

  constructor(url) {
    super();
    this.url = String(url);
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      this.opened?.();
      this.fire(new Event('open'));
    }, 50);
  }
  fire(event) {
    this[`on${event.type}`]?.(event);
    this.dispatchEvent(event);
  }
  receive(data) {
    if (this.readyState === 1)
      this.fire(new MessageEvent('message', { data: JSON.stringify(data) }));
  }
  close(code = 1000, reason = '') {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.closed?.();
    setTimeout(() => this.fire(new CloseEvent('close', { code, reason, wasClean: true })), 0);
  }
}

/** 가상 진료 대화를 한 줄씩 받아쓴 것처럼 보낸다. */
class SpeechSocket extends DemoSocket {
  opened() {
    this.schedule(FIRST_LINE_MS);
  }
  schedule(delay) {
    this.timer = setTimeout(() => {
      const line = LINES[visit?.line ?? LINES.length];
      if (!line) return;
      visit.line += 1;
      // 데모의 녹음 파일은 들은 데까지만 있다 (demo-b/stubs/recorder.js).
      globalThis.__demoHeard = { visitId: visit.id, ms: line.end_ms };
      this.receive({
        tokens: [
          {
            text: line.text,
            start_ms: line.start_ms,
            end_ms: line.end_ms,
            is_final: true,
            speaker: line.rawSpeaker,
          },
          { text: '<end>', is_final: true },
        ],
      });
      this.schedule(LINE_MS);
    }, delay);
  }
  send(data) {
    if (data !== '') return;
    this.receive({ tokens: [{ text: '<fin>', is_final: true }], finished: true });
    this.close();
  }
  closed() {
    clearTimeout(this.timer);
  }
}

class RealtimeSocket extends DemoSocket {
  channels = new Map();
  opened() {
    this.stop = onChange((change) => void this.publish(change));
  }
  closed() {
    this.stop?.();
  }
  send(data) {
    const [joinRef, ref, topic, event, payload] = JSON.parse(data);
    const ok = (response = {}) =>
      this.receive([joinRef, ref, topic, 'phx_reply', { status: 'ok', response }]);
    if (event === 'phx_join') {
      const changes = (payload.config?.postgres_changes ?? []).map((c, i) => ({ id: i + 1, ...c }));
      this.channels.set(topic, { joinRef, changes, claims: this.claims(payload.access_token) });
      ok({ postgres_changes: changes });
      if (changes.length > 0) {
        this.receive([
          joinRef,
          null,
          topic,
          'system',
          {
            status: 'ok',
            extension: 'postgres_changes',
            channel: topic,
            message: 'Subscribed to PostgreSQL',
          },
        ]);
      }
      return;
    }
    const channel = this.channels.get(topic);
    if (event === 'access_token' && channel) channel.claims = this.claims(payload.access_token);
    if (event === 'phx_leave') this.channels.delete(topic);
    if (event !== 'access_token') ok();
  }
  claims(accessToken) {
    return claimsOf(new Headers({ authorization: `Bearer ${accessToken}` }));
  }
  /** 볼 수 있는 사람에게만 보낸다. */
  async publish({ table, type, id }) {
    for (const [topic, { joinRef, changes, claims }] of this.channels) {
      const wanted = changes.filter(
        (c) => c.table === table && (c.event === '*' || c.event === type),
      );
      if (wanted.length === 0) continue;
      const [row] = await asCaller(
        claims,
        `select to_json(t) as body from public."${table}" t where id = $1`,
        [id],
      );
      if (type !== 'DELETE' && !row) continue;
      const ids = wanted
        .filter((c) => {
          const [, column, value] = /^(\w+)=eq\.(.+)$/.exec(c.filter ?? '') ?? [];
          return !column || type === 'DELETE' || String(row.body[column]) === value;
        })
        .map((c) => c.id);
      if (ids.length === 0) continue;
      this.receive([
        joinRef,
        null,
        topic,
        'postgres_changes',
        {
          ids,
          data: {
            schema: 'public',
            table,
            type,
            commit_timestamp: new Date().toISOString(),
            columns: [],
            record: row?.body ?? {},
            old_record: { id },
            errors: null,
          },
        },
      ]);
    }
  }
}

export function installSockets(origin) {
  const Original = globalThis.WebSocket;
  const host = new URL(origin).host;
  globalThis.WebSocket = new Proxy(Original, {
    construct(target, [url, protocols]) {
      const address = new URL(url).host;
      if (address === host) return new RealtimeSocket(url);
      if (address === 'stt-rt.soniox.com') return new SpeechSocket(url);
      return new target(url, protocols);
    },
  });
}

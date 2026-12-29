/** Soniox 실시간 WebSocket 연결. React에 의존하지 않는다. */
export const SONIOX_URL = 'wss://stt-rt.soniox.com/transcribe-websocket';
const MAX_QUEUE_BYTES = 16000 * 2 * 60; // 끊긴 동안 최대 60초 보관
const KEEPALIVE_MS = 5000;
const RETRY_MS = 2000;
const STOP_TIMEOUT_MS = 5000;

export type Token = {
  text: string;
  start_ms?: number;
  end_ms?: number;
  is_final: boolean;
  speaker?: string;
};
export type Utterance = { speaker: string | null; text: string; startMs: number; endMs: number };

export function sttConfig(model: string, terms: string[]) {
  return {
    model,
    audio_format: 'pcm_s16le',
    sample_rate: 16000,
    num_channels: 1,
    language_hints: ['ko'],
    enable_speaker_diarization: true,
    enable_endpoint_detection: true,
    ...(terms.length ? { context: { terms } } : {}),
  };
}

/** 확정 토큰을 문장으로 묶는다. <end>/<fin>이 오거나 화자가 바뀌면 닫는다. */
export function collectUtterances(open: Utterance | null, tokens: Token[]) {
  const done: Utterance[] = [];
  let current: Utterance | null = open ? { ...open } : null;
  let endpoint = false;
  const close = () => {
    if (current && current.text.trim()) done.push({ ...current, text: current.text.trim() });
    current = null;
  };
  for (const token of tokens) {
    if (!token.is_final) continue;
    if (token.text === '<end>' || token.text === '<fin>') {
      endpoint = endpoint || token.text === '<end>';
      close();
      continue;
    }
    const speaker = token.speaker ?? null;
    if (current && (current as Utterance).speaker !== speaker) close();
    current ??= { speaker, text: '', startMs: token.start_ms ?? 0, endMs: token.end_ms ?? 0 };
    current.text += token.text;
    current.endMs = token.end_ms ?? current.endMs;
  }
  return { done, open: current as Utterance | null, endpoint };
}

export type SttStatus = 'connecting' | 'connected' | 'reconnecting';

type Handlers = {
  getKey: () => Promise<{ apiKey: string; model: string }>;
  /** connection: 몇 번째 연결인지. 화자 번호는 연결마다 새로 매겨진다. */
  onUtterance: (u: Utterance, sessionStartByte: number, connection: number) => void;
  onEndpoint: () => void;
  onStatus: (status: SttStatus) => void;
};

export class SonioxSession {
  private ws: WebSocket | null = null;
  private stopped = false;
  private queue: { data: ArrayBuffer; startByte: number }[] = [];
  private queuedBytes = 0;
  private sessionStartByte: number | null = null;
  private open: Utterance | null = null;
  private connection = 0;
  private keepAlive: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  /** 전사되지 못했을 수 있는 구간이 있었는지 */
  hadGap = false;

  constructor(
    private readonly handlers: Handlers,
    private readonly terms: string[] = [],
  ) {}

  async connect(): Promise<void> {
    if (this.stopped) return;
    this.handlers.onStatus(this.connection === 0 ? 'connecting' : 'reconnecting');
    try {
      const { apiKey, model } = await this.handlers.getKey();
      if (this.stopped) return;
      // 키는 서브프로토콜로 보낸다. 설정 메시지의 api_key는 2027-01-15부터 거절된다.
      const ws = new WebSocket(SONIOX_URL, ['soniox-api-key', apiKey]);
      this.ws = ws;
      ws.onopen = () => {
        this.connection += 1;
        this.sessionStartByte = null;
        ws.send(JSON.stringify(sttConfig(model, this.terms)));
        this.handlers.onStatus('connected');
        this.flush();
        this.keepAlive = setInterval(
          () => ws.send(JSON.stringify({ type: 'keepalive' })),
          KEEPALIVE_MS,
        );
      };
      ws.onmessage = (event) => this.receive(String(event.data));
      ws.onclose = () => this.closed();
    } catch {
      this.retry();
    }
  }

  send(data: ArrayBuffer, startByte: number): void {
    this.queue.push({ data, startByte });
    this.queuedBytes += data.byteLength;
    while (this.queuedBytes > MAX_QUEUE_BYTES) {
      this.queuedBytes -= this.queue.shift()!.data.byteLength;
      this.hadGap = true;
    }
    this.flush();
  }

  private flush() {
    if (this.ws?.readyState !== 1) return;
    for (const chunk of this.queue) {
      this.sessionStartByte ??= chunk.startByte;
      this.ws.send(chunk.data);
    }
    this.queue = [];
    this.queuedBytes = 0;
  }

  private receive(raw: string) {
    let message: { tokens?: Token[]; error_code?: number };
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (message.error_code) {
      this.ws?.close();
      return;
    }
    const result = collectUtterances(this.open, message.tokens ?? []);
    this.open = result.open;
    result.done.forEach((u) => this.emit(u));
    if (result.endpoint) this.handlers.onEndpoint();
  }

  private emit(utterance: Utterance) {
    this.handlers.onUtterance(utterance, this.sessionStartByte ?? 0, this.connection);
  }

  private closed() {
    if (this.keepAlive) clearInterval(this.keepAlive);
    this.keepAlive = null;
    if (this.open) this.emit(this.open);
    this.open = null;
    if (!this.stopped) {
      this.hadGap = true;
      this.retry();
    }
  }

  private retry() {
    if (this.stopped) return;
    this.handlers.onStatus('reconnecting');
    this.retryTimer = setTimeout(() => void this.connect(), RETRY_MS);
  }

  /** 남은 음성을 보내고 마지막 결과를 최대 5초 기다린다. */
  stop(): Promise<void> {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) {
      if (this.queuedBytes > 0) this.hadGap = true;
      ws?.close();
      return Promise.resolve();
    }
    this.flush();
    return new Promise((resolve) => {
      const timer = setTimeout(() => ws.close(), STOP_TIMEOUT_MS);
      const onClose = ws.onclose;
      ws.onclose = (event) => {
        clearTimeout(timer);
        onClose?.call(ws, event);
        resolve();
      };
      ws.send(''); // 빈 텍스트 프레임 = 스트림 종료
    });
  }
}

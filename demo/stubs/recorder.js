// 녹음 자리. 데모는 마이크를 켜지 않고, 소리가 들어오는 것처럼 빈 조각만 보낸다.
import { useCallback, useEffect, useRef } from 'react';

const CHUNK_MS = 500;
const CHUNK_BYTES = 16000 * 2 * (CHUNK_MS / 1000);

export class MicrophoneDeniedError extends Error {}

/** 저장한 녹음이 없으므로 올릴 파일도 없다. */
export const recordingFile = () => ({ exists: false, delete: () => undefined });

export function useVisitRecorder(onChunk) {
  const latest = useRef(onChunk);
  useEffect(() => {
    latest.current = onChunk;
  });
  const timer = useRef(null);
  const bytes = useRef(0);

  const stop = useCallback(async () => {
    clearInterval(timer.current);
    timer.current = null;
  }, []);
  const start = useCallback(async () => {
    timer.current ??= setInterval(() => {
      latest.current(new ArrayBuffer(CHUNK_BYTES), bytes.current);
      bytes.current += CHUNK_BYTES;
    }, CHUNK_MS);
    return true;
  }, []);
  useEffect(() => () => clearInterval(timer.current), []);

  return { start, stop };
}

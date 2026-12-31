// 녹음 자리. 받아쓰기 서비스를 연결하기 전까지 마이크를 켜지 않고,
// 가상 진료의 녹음 파일을 들은 데까지 잘라 저장한다 (practice.js).
import { useCallback, useEffect, useRef } from 'react';

export class MicrophoneDeniedError extends Error {}

const CHUNK_MS = 500;
const BYTES_PER_MS = 4; // 녹음 파일은 32kbps
const TAIL_MS = 300;

export const recordingFile = (visitId) => ({
  exists: globalThis.__practice.heardMs(visitId) > 0,
  arrayBuffer: async () => {
    const response = await fetch('/files/live-visit.mp3');
    if (!response.ok) throw new Error('missing file');
    const sound = await response.arrayBuffer();
    return sound.slice(0, (globalThis.__practice.heardMs(visitId) + TAIL_MS) * BYTES_PER_MS);
  },
  delete: () => globalThis.__practice.forget(visitId),
});

/** 소리가 들어오는 것처럼 빈 조각을 보낸다. 가상 대화의 시간은 늘 파일의 처음부터 센다. */
export function useVisitRecorder(onChunk) {
  const latest = useRef(onChunk);
  useEffect(() => {
    latest.current = onChunk;
  });
  const timer = useRef(null);
  const stop = useCallback(async () => {
    clearInterval(timer.current);
    timer.current = null;
  }, []);
  const start = useCallback(async () => {
    timer.current ??= setInterval(() => latest.current(new ArrayBuffer(320), 0), CHUNK_MS);
    return true;
  }, []);
  useEffect(() => () => clearInterval(timer.current), []);
  return { start, stop };
}

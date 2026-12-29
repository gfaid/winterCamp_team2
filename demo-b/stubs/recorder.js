// 녹음 자리. 데모는 마이크를 켜지 않는다. 가상 진료의 녹음 파일을 들은 데까지 잘라 저장한 것처럼 돌려준다.
export { MicrophoneDeniedError, useVisitRecorder } from '../../demo/stubs/recorder';

const BYTES_PER_MS = 4; // 32kbps
const TAIL_MS = 300;

export function recordingFile(visitId) {
  const heard = globalThis.__demoHeard;
  return {
    exists: heard?.visitId === visitId,
    arrayBuffer: async () => {
      const [, content] = globalThis.__demoFiles.live.split(',');
      const sound = Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
      return sound.slice(0, (heard.ms + TAIL_MS) * BYTES_PER_MS).buffer;
    },
    delete: () => delete globalThis.__demoHeard,
  };
}

/** 녹음 형식: 16kHz, 모노, int16. 시간은 모두 "녹음 파일 시작 기준"이다. */
export const SAMPLE_RATE = 16000;
const BYTES_PER_MS = (SAMPLE_RATE * 2) / 1000;
export const WAV_HEADER_BYTES = 44;

export const bytesToMs = (bytes: number) => bytes / BYTES_PER_MS;

export const pcmBytesInWav = (fileSize: number) => Math.max(0, fileSize - WAV_HEADER_BYTES);

/**
 * STT 연결 안의 시간을 녹음 파일의 시간으로 바꾼다.
 * sessionStartByte: 그 연결에 처음 보낸 조각이 파일에서 시작한 위치.
 * STT 시간은 연결마다 0부터 다시 시작하므로 재연결해도 이 값으로 보정한다.
 */
export function toFileMs(tokenMs: number, sessionStartByte: number): number {
  return Math.max(0, Math.round(bytesToMs(sessionStartByte) + tokenMs));
}

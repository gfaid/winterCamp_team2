// ML Kit는 휴대폰에서만 돈다. 웹에서 이 모듈을 불러오면 앱이 멈추므로 따로 둔다.
import type { ReadLine } from './readLine';

export const canReadText = false;

export const readText = (_uri: string): Promise<ReadLine[]> =>
  Promise.reject(new Error('휴대폰 앱에서만 쓸 수 있어요'));

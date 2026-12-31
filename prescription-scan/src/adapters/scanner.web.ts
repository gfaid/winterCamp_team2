// 브라우저에서 화면을 확인할 때만 쓰는 가짜 스캐너. 가상의 처방전을 읽은 것처럼 답한다.
// localStorage의 scan-sample에 clean,one,bad,blank,cancel 을 적으면 촬영할 때마다 차례로 쓴다.
import { page, samplePage } from '@/core/samples';
import type { OcrPage, Scanner } from '@/core/types';

const SAMPLES: Record<string, () => OcrPage> = {
  clean: () => samplePage(),
  one: () => samplePage({ 1: ['643501130 아모디?정5mg', 0.32] }),
  bad: () => samplePage({ 0: ['6485 타이레?', 0.2], 1: ['아?디?정', 0.2], 3: ['로수바?정', 0.3] }),
  blank: () => page([[['영수증', 80, 100]]]),
};
const queue = (globalThis.localStorage?.getItem('scan-sample') ?? 'clean').split(',');
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const scanner: Scanner = {
  async scan() {
    await wait(300);
    const name = queue.length > 1 ? queue.shift() : queue[0];
    return name === 'cancel' ? null : { uri: name ?? 'clean' };
  },
  async read({ uri }) {
    await wait(300);
    return (SAMPLES[uri] ?? samplePage)();
  },
  discard: () => Promise.resolve(),
};

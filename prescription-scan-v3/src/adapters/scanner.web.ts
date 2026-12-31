// 브라우저에서 화면을 확인할 때만 쓰는 가짜 스캐너. 가상의 약봉투나 처방전을 읽은 것처럼 답한다.
// localStorage의 scan-sample에 bag,left,clean,one,bad,blank,cancel 을 적으면 촬영할 때마다 차례로 쓴다.
import { bagPage, page, samplePage } from '@/core/samples';
import type { OcrPage, Quad, Scanner } from '@/core/types';

const SAMPLES: Record<string, () => OcrPage> = {
  bag: () => bagPage(),
  left: () => bagPage('left'),
  clean: () => samplePage(),
  one: () => samplePage({ 1: ['643501130 아모디?정5mg', 0.32] }),
  bad: () => samplePage({ 0: ['6485 타이레?', 0.2], 1: ['아?디?정', 0.2], 3: ['로수바?정', 0.3] }),
  blank: () => page([[['영수증', 80, 100]]]),
};
const read = (uri: string) => (SAMPLES[uri] ?? samplePage)();
const queue = (globalThis.localStorage?.getItem('scan-sample') ?? 'bag').split(',');
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const scanner: Scanner = {
  async scan() {
    await wait(300);
    const name = queue.length > 1 ? queue.shift() : queue[0];
    return name === 'cancel' ? null : { uri: name ?? 'bag' };
  },
  async read({ uri }) {
    await wait(300);
    return read(uri);
  },
  mask({ uri }, { width, height }, { keep, hide }) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d')!;
    const path = (quad: Quad) => {
      const shape = new Path2D();
      quad.forEach(({ x, y }) => shape.lineTo(x, y));
      return shape;
    };
    context.fillRect(0, 0, width, height);
    context.clip(path(keep));
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'black';
    context.font = '26px sans-serif';
    for (const { text, box } of read(uri).lines) {
      context.fillText(text, box.x, box.y + box.height * 0.8, box.width);
    }
    hide.forEach((quad) => context.fill(path(quad)));
    const data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1]!;
    return Promise.resolve({ mediaType: 'image/jpeg', data });
  },
  discard: () => Promise.resolve(),
};

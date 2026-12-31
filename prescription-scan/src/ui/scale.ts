// 화면 폭에 맞춰 모든 크기를 같은 비율로 키운다. 기준은 폭 360, 높이 640이다.
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

const BASE = { width: 360, height: 640 };
// 글자는 18보다 작아지면 안 되므로 줄이지는 않는다 (계약 7절).
const RANGE = { min: 1, max: 1.7 };

export type Scale = (size: number) => number;

export function scaleFor(width: number, height: number): number {
  const ratio = Math.min(width / BASE.width, height / BASE.height);
  return Math.min(RANGE.max, Math.max(RANGE.min, ratio));
}

export function useScale(): Scale {
  const { width, height } = useWindowDimensions();
  const ratio = scaleFor(width, height);
  return useMemo(() => (size) => Math.round(size * ratio * 2) / 2, [ratio]);
}

/** 크기를 비율에 맞춘 스타일. 컴포넌트 밖에서 만들어 쓴다. */
export function makeStyles<T>(create: (s: Scale) => T): () => T {
  return function useStyles() {
    const s = useScale();
    return useMemo(() => create(s), [s]);
  };
}

/** 사진에서 읽은 한 줄 */
export type ReadLine = {
  text: string;
  /** 얼마나 확실하게 읽었는지. 0부터 1까지. 안드로이드에서만 나온다. */
  score: number | null;
  frame: { x: number; y: number; width: number; height: number };
};

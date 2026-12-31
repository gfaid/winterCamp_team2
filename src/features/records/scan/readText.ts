// 사진 속 글자를 휴대폰 안에서 읽는다 (ML Kit). 사진을 밖으로 보내지 않는다.
import { recognizeText } from 'rn-mlkit-ocr';

export const canReadText = true;

/** 읽은 줄들. 한국어 모델은 영어와 숫자도 함께 읽는다. */
export async function readText(uri: string): Promise<string[]> {
  const { blocks } = await recognizeText(uri, 'korean');
  return blocks.flatMap((block) => block.lines.map((line) => line.text));
}

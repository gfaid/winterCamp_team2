// 약봉투 사진에서 약 정보를 읽는 자리. 글자 인식 모델을 바꾸면 이 파일만 바꾼다.
import { Platform } from 'react-native';

import { canReadText, readText } from '@/features/records/scan/readText';
import { env } from '@/lib/env';

import { type BagReading, parseBag, PASS_SCORE, READ_NOTE } from './parseBag';

/** clear: 약 2개, problem: 첫 봉투와 함께 먹으면 안 되는 약, unknown: 자료에 없는 약 */
export type SampleQuality = 'clear' | 'problem' | 'unknown' | 'blurry';

export { PASS_SCORE };

/** 모델을 정하기 전이라 시험용(데모)에서만 촬영을 연다. 아니면 바로 직접 적는다. */
export const canReadBag = env.demoMode;

/** 실제로 사진을 읽는지. iPhone은 신뢰도 점수가 나오지 않아, 브라우저처럼 예시를 보인다. */
export const readsPhoto = canReadText && Platform.OS !== 'ios';

export const REVIEW_NOTE = readsPhoto
  ? READ_NOTE
  : '사진을 읽은 결과가 아니라 시험용 예시예요. 실제 약으로 쓰지 마세요.';

const medicine = (name: string, ingredient: string, days: string) => ({ name, ingredient, days });
const SAMPLES = {
  clear: [medicine('심바스타틴정', '심바스타틴', '7'), medicine('암로디핀정', '암로디핀', '7')],
  problem: [medicine('클래리트로마이신정', '클래리트로마이신', '5')],
  unknown: [medicine('예시약', '', '5')],
  blurry: [],
};

export async function readBag(
  uri: string,
  sample: SampleQuality,
  today: string,
): Promise<BagReading> {
  if (readsPhoto) return parseBag(await readText(uri));
  return {
    score: sample === 'blurry' ? 0 : 1,
    draft: { dispensedOn: today, medicines: SAMPLES[sample] },
  };
}

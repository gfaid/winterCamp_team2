// 약봉투 사진에서 약 정보를 읽는 자리. 글자 인식 모델을 정하면 이 파일만 바꾼다.
import { env } from '@/lib/env';

import type { Draft } from './course';

export type BagReading = {
  /** 얼마나 확실하게 읽었는지. 0부터 1까지 */
  score: number;
  draft: Draft;
};
/** clear: 약 2개, problem: 첫 봉투와 함께 먹으면 안 되는 약, unknown: 자료에 없는 약 */
export type SampleQuality = 'clear' | 'problem' | 'unknown' | 'blurry';

export const SAMPLE_NOTE = '사진을 읽은 결과가 아니라 시험용 예시예요. 실제 약으로 쓰지 마세요.';

const medicine = (name: string, ingredient: string, days: string) => ({ name, ingredient, days });
const SAMPLES = {
  clear: [medicine('심바스타틴정', '심바스타틴', '7'), medicine('암로디핀정', '암로디핀', '7')],
  problem: [medicine('클래리트로마이신정', '클래리트로마이신', '5')],
  unknown: [medicine('예시약', '', '5')],
  blurry: [],
};

/** 임시 값. 실제 약봉투로 시험한 뒤 정한다. 예시 결과는 0 아니면 1이라 이 값에 영향받지 않는다. */
export const PASS_SCORE = 0.8;

/** 모델이 없는 동안에는 데모에서만 예시로 흐름을 본다. 실제 앱에서는 바로 직접 적는다. */
export const canReadBag = env.demoMode;

/** 사진을 읽지 않고 고른 결과를 그대로 돌려준다. 비교를 볼 수 있게 자료에 있는 이름을 쓴다. */
export async function readBag(
  _uri: string,
  sample: SampleQuality,
  today: string,
): Promise<BagReading> {
  return {
    score: sample === 'blurry' ? 0 : 1,
    draft: {
      dispensedOn: today,
      medicines: SAMPLES[sample],
    },
  };
}

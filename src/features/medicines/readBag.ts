// 약봉투 사진에서 약 정보를 읽는 자리. 글자 인식 모델을 바꾸면 이 파일만 바꾼다.
import { Platform } from 'react-native';

import { canReadText, readText } from '@/features/records/scan/readText';
import { env } from '@/lib/env';

import type { Draft } from './course';
import { parseBag } from './parseBag';

export type BagReading = {
  /** 얼마나 확실하게 읽었는지. 0부터 1까지 */
  score: number;
  draft: Draft;
};
/** clear: 약 2개, problem: 첫 봉투와 함께 먹으면 안 되는 약, unknown: 자료에 없는 약 */
export type SampleQuality = 'clear' | 'problem' | 'unknown' | 'blurry';

/**
 * 임시 값. 실제 약봉투로 시험한 뒤 정한다.
 * 깨끗한 가상 약봉투를 ML Kit가 모두 맞게 읽었을 때도 약 이름의 점수가 0.79였다.
 */
export const PASS_SCORE = 0.6;

/** 모델을 정하기 전이라 시험용(데모)에서만 촬영을 연다. 아니면 바로 직접 적는다. */
export const canReadBag = env.demoMode;

/** 실제로 사진을 읽는지. iPhone은 신뢰도 점수가 나오지 않아, 브라우저처럼 예시를 보인다. */
export const readsPhoto = canReadText && Platform.OS !== 'ios';

export const REVIEW_NOTE = readsPhoto
  ? '사진에서 읽은 내용이에요. 잘못 읽었거나 빠진 약이 없는지 약봉투와 꼭 비교해 주세요.'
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

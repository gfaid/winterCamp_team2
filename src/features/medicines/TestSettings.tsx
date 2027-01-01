// 시험할 때만 보는 설정과 점수. 약 관리 앱(medicine-app)에서는 빠진다.
import { AppText, ChoiceGroup, Section } from '@/ui';

import { PASS_SCORE, readsPhoto, type SampleQuality } from './readBag';

type Props = {
  /** 다시 찍기를 한 적이 있는지 */
  failed: boolean;
  /** 마지막 사진의 점수. 읽다가 실패했으면 null */
  score: number | null;
  sample: SampleQuality;
  onSample: (sample: SampleQuality) => void;
};

export function TestSettings({ failed, score, sample, onSample }: Props) {
  return (
    <Section title="시험용 설정">
      {readsPhoto ? (
        <AppText>
          {!failed
            ? '사진 속 글자를 휴대폰 안에서 읽어요.'
            : score === null
              ? '글자 읽기가 실패했어요.'
              : `인식률 ${Math.round(score * 100)}% (임시 기준 ${PASS_SCORE * 100}%)`}
        </AppText>
      ) : (
        <>
          <AppText>아직 사진 속 글자를 읽지 않아요. 어떤 결과를 볼지 골라 주세요.</AppText>
          <ChoiceGroup
            label="사진 결과"
            value={sample}
            onChange={onSample}
            options={[
              { value: 'clear', label: '약 2개 (심바스타틴, 암로디핀)' },
              { value: 'problem', label: '심바스타틴과 병용금기 (클래리트로마이신)' },
              { value: 'unknown', label: '자료에 없는 약 (예시약)' },
              { value: 'blurry', label: '잘 안 읽힘' },
            ]}
          />
        </>
      )}
    </Section>
  );
}

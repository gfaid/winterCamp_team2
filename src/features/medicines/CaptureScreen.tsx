// 약봉투 촬영. 잘 안 읽히면 다시 찍고, 다시 찍기를 다 쓰면 직접 적는다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { CameraDeniedError, discardPhoto, pickPhoto } from '@/features/records/scan/photo';
import { today } from '@/lib/format';
import { AppText, Button, ChoiceGroup, Notice, Screen, Section } from '@/ui';

import type { Draft } from './course';
import { PASS_SCORE, readBag, readsPhoto, type SampleQuality } from './readBag';

export const MAX_RETAKES = 5;

type Props = { onRead: (draft: Draft) => void; onTypeInstead: () => void };

export function CaptureScreen({ onRead, onTypeInstead }: Props) {
  const [failed, setFailed] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const [sample, setSample] = useState<SampleQuality>('clear');

  const shoot = useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: async () => {
      const uri = await pickPhoto('camera');
      if (!uri) return null; // 찍지 않고 돌아오면 횟수를 세지 않는다.
      try {
        const reading = await readBag(uri, sample, today());
        setScore(reading.score);
        return reading.score >= PASS_SCORE ? reading.draft : 'unclear';
      } catch {
        setScore(null);
        return 'unclear' as const; // 읽다가 실패해도 다시 찍게 한다.
      } finally {
        discardPhoto(uri); // 개인정보가 있는 사진은 읽자마자 지운다.
      }
    },
    onSuccess: (result) => {
      if (result === 'unclear') setFailed((count) => count + 1);
      else if (result) onRead(result);
    },
  });

  const left = MAX_RETAKES + 1 - failed;
  const typeInstead = (variant?: 'secondary') => (
    <Button label="직접 적기" variant={variant} onPress={onTypeInstead} />
  );

  if (left === 0) {
    return (
      <Screen footer={typeInstead()}>
        <Section title="글자를 읽지 못했어요">
          <AppText>{`${MAX_RETAKES}번 다시 찍었지만 글자가 잘 보이지 않았어요.`}</AppText>
          <AppText>약봉투를 보고 직접 적어 주세요.</AppText>
        </Section>
      </Screen>
    );
  }
  const denied = shoot.error instanceof CameraDeniedError;
  return (
    <Screen
      footer={
        <>
          <Button
            label={failed ? '다시 찍기' : '사진 찍기'}
            variant={shoot.error ? 'secondary' : 'primary'}
            loading={shoot.isPending}
            onPress={() => shoot.mutate()}
          />
          {shoot.error ? typeInstead() : failed === 0 ? typeInstead('secondary') : null}
        </>
      }
    >
      <Section title="약봉투를 찍어 주세요">
        {failed ? (
          <Notice message={`글자가 잘 안 보여요. 다시 찍어 주세요. ${left}번 더 찍을 수 있어요.`} />
        ) : null}
        {shoot.error ? (
          <Notice
            tone="danger"
            message={
              denied
                ? '카메라를 쓸 수 없어요. 휴대폰 설정에서 카메라를 허용하거나 직접 적어 주세요.'
                : '사진을 찍지 못했어요. 다시 찍거나 직접 적어 주세요.'
            }
          />
        ) : null}
        <AppText>밝은 곳에서 약 이름과 조제일이 보이게, 똑바로 찍어 주세요.</AppText>
        <AppText tone="muted">사진은 읽은 뒤 바로 지워요.</AppText>
      </Section>
      <Section title="시험용 설정">
        {readsPhoto ? (
          <AppText>
            {failed === 0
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
              onChange={setSample}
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
    </Screen>
  );
}

// 약봉투 촬영. 잘 안 읽히면 다시 찍고, 다시 찍기를 다 쓰면 직접 적는다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { CameraDeniedError, discardPhoto, pickPhoto } from '@/features/records/scan/photo';
import { today } from '@/lib/format';
import { AppText, Button, Notice, Screen, Section } from '@/ui';

import type { Draft } from './course';
import { PASS_SCORE, readBag, type SampleQuality } from './readBag';
import { TestSettings } from './TestSettings';

export const MAX_RETAKES = 5;

/** 읽지 못한 이유 */
const REASONS = {
  unclear: '글자가 잘 안 보여요.',
  noMedicine: '글자는 읽었지만 약 이름을 찾지 못했어요.',
  error: '사진을 읽다가 문제가 생겼어요.',
};
type Reason = keyof typeof REASONS;

type Props = {
  onRead: (draft: Draft) => void;
  onTypeInstead: () => void;
  /** 이미 찍어 둔 사진도 고를 수 있는지 (약 관리 앱) */
  canPick?: boolean;
};

export function CaptureScreen({ onRead, onTypeInstead, canPick }: Props) {
  const [failed, setFailed] = useState(0);
  const [reason, setReason] = useState<Reason>('unclear');
  const [score, setScore] = useState<number | null>(null);
  const [sample, setSample] = useState<SampleQuality>('clear');

  const shoot = useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: async (from: 'camera' | 'library'): Promise<Draft | Reason | null> => {
      const uri = await pickPhoto(from);
      if (!uri) return null; // 찍지 않고 돌아오면 횟수를 세지 않는다.
      try {
        const reading = await readBag(uri, sample, today());
        setScore(reading.score);
        if (reading.score >= PASS_SCORE) return reading.draft;
        return reading.noMedicine ? 'noMedicine' : 'unclear';
      } catch {
        setScore(null);
        return 'error'; // 읽다가 실패해도 다시 찍게 한다.
      } finally {
        discardPhoto(uri); // 개인정보가 있는 사진은 읽자마자 지운다.
      }
    },
    onSuccess: (result) => {
      if (typeof result === 'string') {
        setReason(result);
        setFailed((count) => count + 1);
      } else if (result) onRead(result);
    },
  });

  const left = MAX_RETAKES + 1 - failed;
  const typeInstead = <Button label="직접 적기" onPress={onTypeInstead} />;

  if (left === 0) {
    return (
      <Screen footer={typeInstead}>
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
            onPress={() => shoot.mutate('camera')}
          />
          {canPick ? (
            <Button
              label="사진 고르기"
              variant="outline"
              disabled={shoot.isPending}
              onPress={() => shoot.mutate('library')}
            />
          ) : null}
          {shoot.error ? typeInstead : null}
        </>
      }
    >
      <Section title="약봉투를 찍어 주세요">
        {failed ? (
          <Notice
            message={
              canPick
                ? `${REASONS[reason]} 다시 찍거나 더 크고 또렷한 사진을 골라 주세요. ${left}번 더 할 수 있어요.`
                : `${REASONS[reason]} 다시 찍어 주세요. ${left}번 더 찍을 수 있어요.`
            }
          />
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
      <TestSettings failed={failed > 0} score={score} sample={sample} onSample={setSample} />
    </Screen>
  );
}

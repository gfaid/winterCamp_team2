// 촬영부터 저장까지의 화면. 다른 앱에서는 이 컴포넌트에 어댑터와 진료 번호만 넘기면 된다.
import { useEffect, useState, useSyncExternalStore } from 'react';

import { type FlowDeps, type FlowState, PrescriptionFlow } from '@/core/flow';
import type { Prescription } from '@/core/types';
import { AppText, Button, Card, Icon, Loading, Notice, Screen } from '@/ui';

import { CorrectionScreen } from './CorrectionScreen';

type Props = {
  deps: FlowDeps;
  visitId: string | null;
  onDone: (prescription: Prescription) => void;
  onClose: () => void;
};

const WORKING: Record<Extract<FlowState, { step: 'working' }>['task'], string> = {
  scanning: '촬영 화면을 여는 중이에요',
  reading: '글자를 읽고 있어요',
  analyzing: '약 이름을 찾고 있어요',
  rechecking: '고친 내용을 다시 확인하고 있어요',
  saving: '진료 기록에 등록하고 있어요',
};

export function PrescriptionScan({ deps, visitId, onDone, onClose }: Props) {
  const [flow] = useState(() => new PrescriptionFlow(deps, visitId));
  const state = useSyncExternalStore(flow.subscribe, flow.getState, flow.getState);
  const saved = state.step === 'saved' ? state.prescription : null;

  useEffect(() => {
    flow.start();
    return flow.stop;
  }, [flow]);
  useEffect(() => {
    if (saved) onDone(saved);
  }, [saved, onDone]);

  switch (state.step) {
    case 'ready':
      return (
        <Screen
          title="약봉투·처방전 찍기"
          onBack={onClose}
          footer={<Button label="촬영 시작" icon="camera" onPress={() => void flow.capture()} />}
        >
          <Card>
            <Icon name="paper" size={56} />
            <AppText variant="key">약봉투나 처방전을 밝은 곳에 평평하게 놓아 주세요</AppText>
            <AppText>
              자동은 종이가 잘 보이면 저절로 찍어요. 수동은 버튼을 눌러 찍어요. 찍으면 바로 약
              이름을 찾아요.
            </AppText>
          </Card>
          <Card tone="soft">
            <AppText bold>이렇게 써요</AppText>
            <AppText>
              이름, 번호, 병원, 약국이 적힌 곳을 검게 가린 사진을 AI에 보내 약 이름을 찾아요. 종이
              모양에 따라 덜 가려질 수 있어요.
            </AppText>
            <AppText>찍은 원본 사진은 가린 뒤 휴대폰에서 지워요.</AppText>
          </Card>
        </Screen>
      );
    case 'retake':
      return (
        <Screen
          title="다시 찍기"
          onBack={onClose}
          footer={<Button label="다시 찍기" icon="camera" onPress={() => void flow.capture()} />}
        >
          <Notice
            tone="warning"
            title={
              state.total > 0
                ? `약 ${state.total}개 중 ${state.errors}개를 알아보기 어려워요`
                : '약 이름을 찾지 못했어요'
            }
          >
            약 이름이 적힌 쪽이 화면에 꽉 차게 한 번만 더 찍어 주세요.
          </Notice>
          <Card>
            <AppText variant="key">이렇게 하면 잘 읽혀요</AppText>
            <AppText>· 글자가 똑바로 보이는 방향으로 찍어요.</AppText>
            <AppText>· 그림자가 지지 않는 밝은 곳에서 찍어요.</AppText>
            <AppText>· 접힌 곳을 펴고 평평하게 놓아요.</AppText>
            <AppText>· 글자가 흐리지 않게 휴대폰을 가만히 들어요.</AppText>
          </Card>
        </Screen>
      );
    case 'correct':
      return (
        <CorrectionScreen
          medicines={state.medicines}
          onSubmit={(corrections) => void flow.correct(state.medicines, corrections)}
          onClose={onClose}
        />
      );
    case 'nothing':
      return (
        <Screen
          title="약봉투·처방전 찍기"
          onBack={onClose}
          footer={<Button label="처음으로" onPress={onClose} />}
        >
          <Notice tone="warning" title="저장할 약을 찾지 못했어요">
            약 이름이 적힌 쪽을 찍었는지 확인해 주세요. 저장한 것은 없어요.
          </Notice>
        </Screen>
      );
    case 'failed':
      return (
        <Screen
          title="약봉투·처방전 찍기"
          onBack={onClose}
          footer={<Button label="다시 시도" onPress={() => void flow.retry()} />}
        >
          <Notice tone="danger" title="마치지 못했어요">
            {friendlyMessage(state.error)}
          </Notice>
        </Screen>
      );
    case 'working':
      return (
        <Screen centered>
          <Loading label={WORKING[state.task]} />
        </Screen>
      );
    case 'saved':
      return (
        <Screen centered>
          <Loading label={WORKING.saving} />
        </Screen>
      );
  }
}

/** 어댑터가 만든 오류의 문구만 보여 준다. 모르는 오류의 원문은 보이지 않는다. */
function friendlyMessage(error: unknown): string {
  return error instanceof Error && /^(Analyzer|Scanner)Error$/.test(error.name)
    ? error.message
    : '잠시 후 다시 시도해 주세요.';
}

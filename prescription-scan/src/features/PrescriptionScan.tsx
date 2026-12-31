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
  saving: '저장하고 있어요',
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
          title="처방전 찍기"
          onBack={onClose}
          footer={<Button label="촬영 시작" icon="camera" onPress={() => void flow.capture()} />}
        >
          <Card>
            <Icon name="paper" size={56} />
            <AppText variant="key">처방전을 밝은 곳에 평평하게 놓아 주세요</AppText>
            <AppText>종이 전체가 화면에 들어오면 저절로 찍혀요. 버튼을 누르지 않아도 돼요.</AppText>
          </Card>
          <Card tone="soft">
            <AppText bold>이렇게 써요</AppText>
            <AppText>
              글자는 휴대폰에서 읽어요. 이름, 주민번호, 병원이 적힌 줄은 찾아서 빼고, 나머지 글자만
              AI에 보내 약 이름을 찾아요.
            </AppText>
            <AppText>사진은 글자를 읽은 뒤 지워요.</AppText>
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
            한 번만 더 찍어 주세요.
          </Notice>
          <Card>
            <AppText variant="key">이렇게 하면 잘 읽혀요</AppText>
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
          title="처방전 찍기"
          onBack={onClose}
          footer={<Button label="처음으로" onPress={onClose} />}
        >
          <Notice tone="warning" title="저장할 약을 찾지 못했어요">
            처방전이 맞는지 확인해 주세요. 저장한 것은 없어요.
          </Notice>
        </Screen>
      );
    case 'failed':
      return (
        <Screen
          title="처방전 찍기"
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
          <Loading label="저장했어요" />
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

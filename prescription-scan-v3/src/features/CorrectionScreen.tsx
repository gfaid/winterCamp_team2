import { useState } from 'react';

import type { CheckedMedicine, Problem } from '@/core/types';
import type { Correction } from '@/core/verify';
import { AppText, Button, Card, Notice, Pill, Screen } from '@/ui';
import { describeAmounts } from '@/ui/format';
import { fromDraft, type MedicineDraft, MedicineForm, toDraft } from '@/ui/MedicineForm';

type Props = {
  medicines: CheckedMedicine[];
  onSubmit: (corrections: Record<string, Correction>) => void;
  onClose: () => void;
};

const REASONS: Record<Problem, string> = {
  missed: '약 이름을 읽지 못했어요',
  unclear: '글자가 흐려요',
  not_found: '약 목록에 없는 이름이에요',
};

export function CorrectionScreen({ medicines, onSubmit, onClose }: Props) {
  const problems = medicines.filter((medicine) => medicine.problem !== null);
  const fine = medicines.filter((medicine) => medicine.problem === null);
  const [drafts, setDrafts] = useState<Record<string, MedicineDraft>>(() =>
    Object.fromEntries(problems.map((medicine) => [medicine.key, toDraft(medicine)])),
  );
  const [removed, setRemoved] = useState<Record<string, boolean>>({});

  const submit = () =>
    onSubmit(
      Object.fromEntries(
        Object.entries(drafts).map(([key, draft]) => [
          key,
          { ...fromDraft(draft), removed: !!removed[key] },
        ]),
      ),
    );

  return (
    <Screen
      title="약 이름 확인"
      onBack={onClose}
      footer={<Button label="다 고쳤어요" onPress={submit} />}
    >
      <Notice tone="warning" title={`${problems.length}개만 확인해 주세요`}>
        약봉투나 처방전을 보고 고쳐 주세요. 모르겠으면 비워 두셔도 돼요.
      </Notice>
      {problems.map((medicine, index) => (
        <Card key={medicine.key}>
          <Pill tone="warning" label={REASONS[medicine.problem ?? 'unclear']} />
          {medicine.sourceText ? (
            <AppText tone="muted">휴대폰이 읽은 글자: {medicine.sourceText}</AppText>
          ) : null}
          {removed[medicine.key] ? (
            <>
              <AppText bold>약이 아니라서 저장하지 않아요.</AppText>
              <Button
                label="되돌리기"
                variant="outline"
                onPress={() => setRemoved({ ...removed, [medicine.key]: false })}
              />
            </>
          ) : (
            <>
              <MedicineForm
                position={index + 1}
                draft={drafts[medicine.key] ?? toDraft(medicine)}
                onChange={(draft) => setDrafts({ ...drafts, [medicine.key]: draft })}
              />
              <Button
                label="이건 약이 아니에요"
                variant="outline"
                accessibilityLabel={`${index + 1}번째는 약이 아니에요`}
                onPress={() => setRemoved({ ...removed, [medicine.key]: true })}
              />
            </>
          )}
        </Card>
      ))}
      {fine.length > 0 ? (
        <Card tone="soft">
          <AppText bold>잘 읽은 약 {fine.length}개</AppText>
          {fine.map((medicine) => (
            <AppText key={medicine.key}>
              {medicine.name}
              {describeAmounts(medicine) ? ` (${describeAmounts(medicine)})` : ''}
            </AppText>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

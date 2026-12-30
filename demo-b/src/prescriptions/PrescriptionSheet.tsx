import { useState } from 'react';

import { errorMessage } from '@/lib/errorMessage';
import { Button, ConfirmButton, Notice, Sheet } from '@/ui';

import { EMPTY_DRAFT, isReady, PrescriptionFields, toDraft } from './PrescriptionFields';
import { type Prescription, useDeletePrescription, useSavePrescription } from './usePrescriptions';

/** 진료에서 받은 약을 더하거나 고친다. */
export function PrescriptionSheet({
  visitId,
  prescription,
  onClose,
}: {
  visitId: string;
  prescription: Prescription | null;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(
    prescription
      ? {
          name: prescription.item.name,
          dosage: prescription.item.dosage,
          instruction: prescription.instruction,
          days: prescription.days === null ? '' : String(prescription.days),
        }
      : EMPTY_DRAFT,
  );
  const save = useSavePrescription(visitId);
  const remove = useDeletePrescription();
  const failed = save.error ?? remove.error;
  return (
    <Sheet
      title={prescription ? '받은 약 고치기' : '받은 약 추가'}
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button
            flex
            label="저장"
            disabled={!isReady(draft)}
            loading={save.isPending}
            onPress={() =>
              save.mutate({ id: prescription?.item.id, ...toDraft(draft) }, { onSuccess: onClose })
            }
          />
        </>
      }
    >
      <PrescriptionFields value={draft} onChange={setDraft} />
      {failed ? <Notice tone="danger" message={errorMessage(failed)} /> : null}
      {prescription ? (
        <ConfirmButton
          label="이 약 지우기"
          question="이 진료에서 받은 약에서 지울까요?"
          confirmLabel="네, 지울게요"
          loading={remove.isPending}
          onConfirm={() => remove.mutate(prescription.item.id, { onSuccess: onClose })}
        />
      ) : null}
    </Sheet>
  );
}

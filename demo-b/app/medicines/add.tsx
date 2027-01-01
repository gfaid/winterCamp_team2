import { useLocalSearchParams } from 'expo-router';

import { AddScreen } from '@/features/medicines/AddScreen';
import { ConsentGate } from '@/features/medicines/ConsentGate';
import { today } from '@/lib/format';
import { isTryCase, tryDraft } from '@b/medicine/tryDrafts';

export default function AddMedicineRoute() {
  const params = useLocalSearchParams<{ try?: string }>();
  return (
    <ConsentGate>
      {isTryCase(params.try) ? (
        <AddScreen initial={tryDraft(params.try, today())} doneLabel="기능 확인하기로 돌아가기" />
      ) : (
        <AddScreen />
      )}
    </ConsentGate>
  );
}

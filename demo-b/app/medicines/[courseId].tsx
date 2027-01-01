import { useLocalSearchParams } from 'expo-router';

import { useSession } from '@/contracts';
import { ConsentGate } from '@/features/medicines/ConsentGate';
import { DetailScreen } from '@/features/medicines/DetailScreen';
import { otherMedicines } from '@b/medicine/otherMedicines';
import { usePrescriptions } from '@b/prescriptions/usePrescriptions';

export default function MedicineRoute() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const { userId } = useSession();
  const { data } = usePrescriptions(userId);
  return (
    <ConsentGate>
      <DetailScreen courseId={courseId} others={data && otherMedicines(data)} />
    </ConsentGate>
  );
}

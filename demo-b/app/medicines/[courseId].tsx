import { useLocalSearchParams } from 'expo-router';

import { ConsentGate } from '@/features/medicines/ConsentGate';
import { DetailScreen } from '@/features/medicines/DetailScreen';

export default function MedicineRoute() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return (
    <ConsentGate>
      <DetailScreen courseId={courseId} />
    </ConsentGate>
  );
}

import { useLocalSearchParams } from 'expo-router';

import { DetailScreen } from '@/features/medicines/DetailScreen';

export default function MedicineRoute() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return <DetailScreen courseId={courseId} />;
}

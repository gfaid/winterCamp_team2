import { useLocalSearchParams } from 'expo-router';

import { RecordDetailScreen } from '@/features/records/screens/RecordDetailScreen';

export default function RecordDetailRoute() {
  const { visitId } = useLocalSearchParams<{ visitId: string }>();
  return <RecordDetailScreen visitId={visitId} />;
}

import { useLocalSearchParams } from 'expo-router';

import { RecordDetailScreen } from '@b/records/RecordDetailScreen';

export default function RecordDetailRoute() {
  const { visitId } = useLocalSearchParams<{ visitId: string }>();
  return <RecordDetailScreen key={visitId} visitId={visitId} />;
}

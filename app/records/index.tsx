import { useLocalSearchParams } from 'expo-router';

import { TimelineScreen } from '@/features/records/screens/TimelineScreen';

export default function RecordsRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  // 다른 사람으로 바뀌면 검색 조건을 처음부터 다시 시작한다.
  return <TimelineScreen key={patientId ?? 'me'} patientId={patientId} />;
}

import { useLocalSearchParams } from 'expo-router';

import { RecordsScreen } from '@b/records/RecordsScreen';

export default function RecordsRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  // 다른 사람으로 바뀌면 검색 조건을 처음부터 다시 시작한다.
  return <RecordsScreen key={patientId ?? 'me'} patientId={patientId} />;
}

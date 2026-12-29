import { useLocalSearchParams } from 'expo-router';

import { QuestionsScreen } from '@/features/records/screens/QuestionsScreen';

export default function QuestionsRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  return <QuestionsScreen key={patientId ?? 'me'} patientId={patientId} />;
}

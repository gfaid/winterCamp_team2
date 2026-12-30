import { useLocalSearchParams } from 'expo-router';

import { QuestionsScreen } from '@b/questions/QuestionsScreen';

export default function QuestionsRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  return <QuestionsScreen patientId={patientId} />;
}

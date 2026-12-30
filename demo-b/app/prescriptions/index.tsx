import { useLocalSearchParams } from 'expo-router';

import { PrescriptionsScreen } from '@b/prescriptions/PrescriptionsScreen';

export default function PrescriptionsRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  return <PrescriptionsScreen patientId={patientId} />;
}

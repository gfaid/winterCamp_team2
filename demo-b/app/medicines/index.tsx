import { useLocalSearchParams } from 'expo-router';

import { MedicinesScreen } from '@b/medicine/MedicinesScreen';

export default function MedicinesRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  return <MedicinesScreen patientId={patientId} />;
}

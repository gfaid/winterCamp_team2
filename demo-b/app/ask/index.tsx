import { useLocalSearchParams } from 'expo-router';

import { useSession } from '@/contracts';
import { Loading, Screen } from '@/ui';
import { AskRecords } from '@b/records/AskRecords';

/** 한 진료가 아니라 모든 진료 기록에 물어본다. */
export default function AskRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const { userId } = useSession();
  if (!userId) return <Loading />;
  return (
    <Screen>
      <AskRecords patientId={patientId ?? userId} userId={userId} />
    </Screen>
  );
}

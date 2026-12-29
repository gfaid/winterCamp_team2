import { useLocalSearchParams } from 'expo-router';

import { ShareScreen } from '@/features/family/ShareScreen';

export default function ShareRoute() {
  const { linkId } = useLocalSearchParams<{ linkId: string }>();
  return <ShareScreen linkId={linkId} />;
}

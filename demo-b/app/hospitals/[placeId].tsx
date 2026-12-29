import { useLocalSearchParams } from 'expo-router';

import { PlaceScreen } from '@b/places/PlaceScreen';

export default function PlaceRoute() {
  const { placeId } = useLocalSearchParams<{ placeId: string }>();
  return <PlaceScreen placeKey={placeId} />;
}

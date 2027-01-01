import { ConsentGate } from '@/features/medicines/ConsentGate';
import { TryScreen } from '@b/medicine/TryScreen';

export default function TryRoute() {
  return (
    <ConsentGate>
      <TryScreen />
    </ConsentGate>
  );
}

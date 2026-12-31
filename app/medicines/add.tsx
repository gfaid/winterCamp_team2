import { ConsentGate } from '@/features/medicines/ConsentGate';
import { ReviewScreen } from '@/features/medicines/ReviewScreen';

export default function AddMedicineRoute() {
  return (
    <ConsentGate>
      <ReviewScreen />
    </ConsentGate>
  );
}

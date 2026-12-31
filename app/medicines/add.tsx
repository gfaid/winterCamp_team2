import { ConsentGate } from '@/features/medicines/ConsentGate';
import { AddScreen } from '@/features/medicines/AddScreen';

export default function AddMedicineRoute() {
  return (
    <ConsentGate>
      <AddScreen />
    </ConsentGate>
  );
}

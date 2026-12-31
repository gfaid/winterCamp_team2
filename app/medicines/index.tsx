import { ConsentGate } from '@/features/medicines/ConsentGate';
import { ScheduleScreen } from '@/features/medicines/ScheduleScreen';

export default function MedicinesRoute() {
  return (
    <ConsentGate>
      <ScheduleScreen />
    </ConsentGate>
  );
}

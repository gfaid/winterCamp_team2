// demo-b/src/prescriptions/usePrescriptions.ts 대신 쓴다. 이 앱에는 진료와 처방이 없다.
import type { Prescriptions } from '@b/prescriptions/usePrescriptions';

const NONE: Prescriptions = { visits: [], schedule: [] };
const RESULT = { data: NONE, error: null, refetch: async () => undefined };

export const usePrescriptions = (_userId: string | null) => RESULT;
export const fetchPrescriptions = async (_userId: string) => NONE;

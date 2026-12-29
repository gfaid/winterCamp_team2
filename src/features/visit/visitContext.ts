/** 담아 둔 질문과 최근 진료를 미리 불러와 기기에 둔다. 네트워크가 없어도 질문은 보여야 한다. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getVisitContext, type VisitContext } from '@/contracts';

export async function loadVisitContext(patientId: string): Promise<VisitContext> {
  const key = `visit:context:${patientId}`;
  try {
    const context = await getVisitContext(patientId);
    await AsyncStorage.setItem(key, JSON.stringify(context));
    return context;
  } catch {
    const cached = await AsyncStorage.getItem(key);
    return cached ? (JSON.parse(cached) as VisitContext) : { pendingQuestions: [], recentVisits: [] };
  }
}

import { callFunction } from '@/lib/callFunction';
import { supabase } from '@/lib/supabase';

/** 이 시간 안에 만든 끝나지 않은 진료는 다시 쓴다. 앱이 꺼졌던 진료로 돌아갈 수 있다. */
const REUSE_MS = 3 * 60 * 60 * 1000;

const pending = new Map<string, Promise<{ visitId: string }>>();

async function findOrCreate(hospitalId?: string): Promise<{ visitId: string }> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) throw new Error('로그인이 필요해요');

  let query = supabase
    .from('visits')
    .select('id')
    .eq('patient_id', userId)
    .in('status', ['arrived', 'in_progress'])
    .gte('created_at', new Date(Date.now() - REUSE_MS).toISOString());
  if (hospitalId) query = query.eq('hospital_id', hospitalId);
  const existing = await query.order('created_at', { ascending: false }).limit(1);
  if (existing.error) throw new Error(existing.error.message);
  const reused = existing.data[0];
  if (reused) return { visitId: reused.id };

  const created = await supabase
    .from('visits')
    .insert({ patient_id: userId, hospital_id: hospitalId ?? null, status: 'arrived' })
    .select('id')
    .single();
  if (created.error) throw new Error(created.error.message);
  const visitId = created.data.id;

  // 보호자 알림은 실패해도 진료를 막지 않는다.
  void callFunction('notify', { type: 'visit_arrived', visitId }).catch(() => undefined);
  return { visitId };
}

/** 계약 5절의 진료 시작. 같은 요청이 겹치면 하나만 실행한다. */
export function startVisitManually(hospitalId?: string): Promise<{ visitId: string }> {
  const key = hospitalId ?? '';
  const running = pending.get(key);
  if (running) return running;
  const request = findOrCreate(hospitalId).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

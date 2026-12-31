import type { VisitDirectory } from '@/core/types';

import { supabase } from './supabase';

type VisitRow = {
  id: string;
  created_at: string;
  hospitals: { name: string } | null;
};

/** 본 앱의 진료 기록을 읽기만 한다. 볼 수 있는 진료는 서버의 권한 규칙이 정한다. */
export const visits: VisitDirectory = {
  async recent() {
    const { data: auth } = await supabase.auth.getSession();
    const { data, error } = await supabase
      .from('visits')
      .select('id, created_at, hospitals(name)')
      .eq('patient_id', auth.session?.user.id ?? '')
      .order('created_at', { ascending: false })
      .limit(5)
      .returns<VisitRow[]>();
    if (error) throw error;
    return data.map((row) => ({
      id: row.id,
      date: row.created_at,
      hospitalName: row.hospitals?.name ?? '병원 이름 없음',
    }));
  },
};

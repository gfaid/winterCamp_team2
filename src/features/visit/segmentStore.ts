/** 확정 문장을 저장한다. 저장하지 못한 문장은 기기에 남겨 두었다가 다시 보낸다. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

export type Segment = {
  visit_id: string;
  seq: number;
  raw_speaker: string | null;
  text: string;
  start_ms: number;
  end_ms: number;
};

const key = (visitId: string) => `visit:segments:${visitId}`;

export function createSegmentStore(visitId: string) {
  let pending: Segment[] = [];
  let all: Segment[] = [];
  let nextSeq = 0;
  let chain: Promise<unknown> = Promise.resolve();

  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const result = chain.then(work, work);
    chain = result.catch(() => undefined);
    return result;
  };
  let restored = false;
  /** 기기에 남은 문장을 한 번만 읽는다. 녹음 없이 마칠 때도 빠뜨리지 않는다. */
  const restore = async () => {
    if (restored) return;
    const stored = await AsyncStorage.getItem(key(visitId));
    pending = [...(stored ? (JSON.parse(stored) as Segment[]) : []), ...pending];
    restored = true;
  };
  const persist = () => AsyncStorage.setItem(key(visitId), JSON.stringify(pending));

  const send = async () => {
    if (pending.length === 0) return true;
    const batch = [...pending];
    const { error } = await supabase
      .from('transcript_segments')
      .upsert(batch, { onConflict: 'visit_id,seq', ignoreDuplicates: true });
    if (error) return false;
    pending = pending.filter((s) => !batch.includes(s));
    await persist();
    return true;
  };

  return {
    /** 이어서 녹음할 때를 위해 저장된 것과 기기에 남은 것을 읽는다. */
    load: () =>
      serial(async () => {
        await restore();
        const { data, error } = await supabase
          .from('transcript_segments')
          .select('visit_id, seq, raw_speaker, text, start_ms, end_ms')
          .eq('visit_id', visitId)
          .order('seq');
        all = [...(data ?? []), ...pending].sort((a, b) => a.seq - b.seq);
        nextSeq = all.reduce((max, s) => Math.max(max, s.seq + 1), nextSeq);
        // 서버의 마지막 번호를 모르면 겹치지 않게 시각으로 번호를 잡는다.
        // 겹치면 upsert가 새 문장을 버린다.
        if (error) nextSeq = Math.max(nextSeq, Math.floor(Date.now() / 1000) - 1_750_000_000);
      }),
    add: (segment: Omit<Segment, 'visit_id' | 'seq'>) => {
      const next = { ...segment, visit_id: visitId, seq: nextSeq++ };
      all.push(next);
      pending.push(next);
      void serial(async () => {
        await persist();
        await send();
      }).catch(() => undefined);
      return next;
    },
    /** 모두 저장됐으면 true */
    flush: () =>
      serial(async () => {
        await restore();
        return send();
      }),
    recent: (count: number) => all.slice(-count),
  };
}

export type SegmentStore = ReturnType<typeof createSegmentStore>;

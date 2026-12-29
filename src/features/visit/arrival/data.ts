import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import type { NewHospital } from './form';
import { type ArrivalHospital, clampRadius } from './regions';

export class OfflineError extends Error {}

/** postgrest-js는 서버에 닿지 못하면 status 0을 돌려준다. */
function check({ error, status }: { error: { message: string } | null; status: number }): void {
  if (!error) return;
  if (status === 0) throw new OfflineError(error.message);
  throw new Error(error.message);
}

export const hospitalsKey = (userId: string | null) => ['hospitals', userId] as const;

export async function fetchHospitals(userId: string): Promise<ArrivalHospital[]> {
  const response = await supabase
    .from('user_hospitals')
    .select('hospital_id, radius_m, geofence_enabled, hospitals(name, address, lat, lng)')
    .eq('user_id', userId);
  check(response);
  return (response.data ?? [])
    .flatMap((row) =>
      row.hospitals
        ? [
            {
              hospitalId: row.hospital_id,
              name: row.hospitals.name,
              address: row.hospitals.address,
              lat: row.hospitals.lat,
              lng: row.hospitals.lng,
              radiusM: row.radius_m,
              alertEnabled: row.geofence_enabled,
            },
          ]
        : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

export function useHospitals(userId: string | null) {
  return useQuery({
    queryKey: hospitalsKey(userId),
    queryFn: () => fetchHospitals(userId as string),
    enabled: userId !== null,
  });
}

export function useHospitalMutations(userId: string | null) {
  const client = useQueryClient();
  const onSettled = () => client.invalidateQueries({ queryKey: hospitalsKey(userId) });
  const requireUser = () => {
    if (!userId) throw new Error('로그인이 필요해요');
    return userId;
  };

  const add = useMutation({
    mutationFn: async (input: NewHospital) => {
      const user = requireUser();
      const created = await supabase
        .from('hospitals')
        .insert({
          name: input.name,
          address: input.address,
          lat: input.lat,
          lng: input.lng,
          created_by: user,
        })
        .select('id')
        .single();
      check(created);
      if (!created.data) throw new Error('병원을 저장하지 못했어요');
      check(
        await supabase.from('user_hospitals').insert({
          user_id: user,
          hospital_id: created.data.id,
          radius_m: clampRadius(input.radiusM),
          geofence_enabled: input.alertEnabled,
        }),
      );
    },
    onSettled,
  });

  const update = useMutation({
    mutationFn: async (input: { hospitalId: string; radiusM: number; alertEnabled: boolean }) => {
      check(
        await supabase
          .from('user_hospitals')
          .update({
            radius_m: clampRadius(input.radiusM),
            geofence_enabled: input.alertEnabled,
          })
          .eq('user_id', requireUser())
          .eq('hospital_id', input.hospitalId),
      );
    },
    onSettled,
  });

  // hospitals 행은 RLS상 지울 수 없다. 내 목록에서만 뺀다.
  const remove = useMutation({
    mutationFn: async (hospitalId: string) => {
      check(
        await supabase
          .from('user_hospitals')
          .delete()
          .eq('user_id', requireUser())
          .eq('hospital_id', hospitalId),
      );
    },
    onSettled,
  });

  return { add, update, remove };
}

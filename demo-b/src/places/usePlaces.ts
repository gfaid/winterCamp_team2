import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useSession } from '@/contracts';
import { hospitalsKey } from '@/features/visit/arrival/data';
import { clampRadius, DEFAULT_RADIUS_M } from '@/features/visit/arrival/regions';
import { unwrap } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { eventsKey } from '@b/calendar/useEvents';
import { demoDb } from '@b/lib/db';

import type { Point } from './geo';
import { searchKakao, useKakao } from './kakao';
import { departmentsOf, type Place, withoutKnown } from './places';

export const placesKey = ['places'] as const;

const COLUMNS = 'id, name, address, phone, lat, lng';

/** known은 상세 화면이 찾는 모든 곳, shown은 목록과 지도에 보일 곳이다. */
export function usePlaces() {
  const { userId } = useSession();
  return useQuery({
    queryKey: [...placesKey, userId],
    enabled: userId !== null,
    queryFn: async () => {
      const [hospitals, saved, pharmacies] = await Promise.all([
        unwrap(supabase.from('hospitals').select(`${COLUMNS}, created_by`)),
        unwrap(
          supabase
            .from('user_hospitals')
            .select('hospital_id, radius_m, geofence_enabled')
            .eq('user_id', userId!),
        ),
        unwrap(demoDb.from('pharmacies').select(COLUMNS)),
      ]);
      const mine = new Map(saved.map((row) => [row.hospital_id, row]));
      const known: Place[] = [
        ...hospitals.map(({ id, created_by, ...spot }): Place => {
          const row = mine.get(id);
          return {
            ...spot,
            key: `h-${id}`,
            kind: 'hospital',
            hospitalId: id,
            departments: departmentsOf(spot.name),
            sample: created_by === null,
            mine: row ? { radiusM: row.radius_m, alertEnabled: row.geofence_enabled } : null,
          };
        }),
        ...pharmacies.map(({ id, ...spot }): Place => ({
          ...spot,
          key: `p-${id}`,
          kind: 'pharmacy',
          hospitalId: null,
          departments: [],
          sample: true,
          mine: null,
        })),
      ];
      // 다른 사람이 직접 적어 넣은 병원은 보이지 않는다.
      return { known, shown: known.filter((place) => place.sample || place.mine) };
    },
  });
}

/** 카카오맵에서 찾은 곳. 상세 화면이 다시 찾을 수 있게 이 창에서만 기억한다. */
const remembered = new Map<string, Place>();

const TYPING_MS = 400;

/** query가 빈 글자면 가까운 곳을, null이면 아무것도 찾지 않는다. */
export function useKakaoPlaces(query: string | null, known: Place[], me: Point) {
  const ready = useKakao() === 'ready';
  const [settled, setSettled] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query), TYPING_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const result = useQuery({
    queryKey: ['kakao', settled, me.lat, me.lng],
    enabled: ready && settled !== null && query !== null,
    queryFn: async () => {
      const found = await searchKakao(settled!, me);
      found.forEach((place) => remembered.set(place.key, place));
      return found;
    },
  });
  return {
    found: query === null ? [] : withoutKnown(result.data ?? [], known),
    searching: ready && query !== null && (query !== settled || result.isPending),
    failed: result.isError,
  };
}

export function usePlace(key: string) {
  const { data, error, refetch } = usePlaces();
  const place = data?.known.find((item) => item.key === key) ?? remembered.get(key) ?? null;
  return { place, loaded: !!data, error, refetch };
}

type NewPlace = Pick<Place, 'name' | 'address' | 'phone'> & Point;

const refresh = () =>
  Promise.all(
    [placesKey, hospitalsKey(null).slice(0, 1), eventsKey].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );

async function createHospital(place: NewPlace, userId: string): Promise<string> {
  const { name, address, phone, lat, lng } = place;
  const row = await unwrap(
    supabase
      .from('hospitals')
      .insert({ name, address, phone, lat, lng, created_by: userId })
      .select('id')
      .single(),
  );
  return row.id;
}

export function usePlaceMutations() {
  const { userId } = useSession();

  /** 카카오맵에서 찾은 병원은 표에 먼저 넣어야 진료나 일정과 이을 수 있다. */
  const ensure = async (place: Place) => {
    if (place.hospitalId) return place.hospitalId;
    const id = await createHospital(place, userId!);
    await refresh();
    return id;
  };

  const save = useMutation({
    mutationFn: async (place: Place | NewPlace) => {
      const known = 'hospitalId' in place ? place.hospitalId : null;
      const id = known ?? (await createHospital(place, userId!));
      await unwrap(
        supabase
          .from('user_hospitals')
          .insert({ user_id: userId!, hospital_id: id, radius_m: DEFAULT_RADIUS_M }),
      );
      return id;
    },
    onSettled: refresh,
  });

  const change = useMutation({
    mutationFn: async (input: { id: string; radiusM: number; alertEnabled: boolean }) => {
      await unwrap(
        supabase
          .from('user_hospitals')
          .update({ radius_m: clampRadius(input.radiusM), geofence_enabled: input.alertEnabled })
          .eq('user_id', userId!)
          .eq('hospital_id', input.id),
      );
    },
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await unwrap(
        supabase.from('user_hospitals').delete().eq('user_id', userId!).eq('hospital_id', id),
      );
    },
    onSettled: refresh,
  });

  return { ensure, save, change, remove };
}

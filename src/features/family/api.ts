import { useMutation, useQuery } from '@tanstack/react-query';

import type { Ward } from '@/contracts/types';
import { unwrap } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

import { useSession } from '../account/session';
import { type FamilyLink, toWards } from './links';

export type Member = { userId: string; name: string; isOwner: boolean };
export type Plan = { ownerId: string; maxMembers: number; members: Member[] };

export function usePlan() {
  const { userId } = useSession();
  return useQuery({
    queryKey: ['family', 'plan', userId],
    enabled: userId !== null,
    queryFn: async (): Promise<Plan | null> => {
      const plan = await unwrap(
        supabase.from('subscriptions')
          .select('owner_id, max_members, subscription_members(user_id, role, joined_at, profiles(display_name))')
          .order('joined_at', { referencedTable: 'subscription_members' }).maybeSingle(),
      );
      return plan && {
        ownerId: plan.owner_id,
        maxMembers: plan.max_members,
        members: plan.subscription_members.map((m) => ({
          userId: m.user_id,
          name: m.profiles?.display_name || '이름 없음',
          isOwner: m.role === 'owner',
        })),
      };
    },
  });
}

export function useLinks() {
  const { userId } = useSession();
  return useQuery({
    queryKey: ['family', 'links', userId],
    enabled: userId !== null,
    queryFn: async (): Promise<FamilyLink[]> => {
      const rows = await unwrap(
        supabase.from('family_links')
          .select(
            '*, guardian:profiles!family_links_guardian_id_fkey(display_name), ward:profiles!family_links_ward_id_fkey(display_name, is_minor)',
          )
          .neq('status', 'revoked').order('created_at'),
      );
      return rows.map((row) => ({
        id: row.id,
        guardianId: row.guardian_id,
        wardId: row.ward_id,
        guardianName: row.guardian?.display_name || '이름 없음',
        wardName: row.ward?.display_name || '이름 없음',
        wardIsMinor: row.ward?.is_minor ?? false,
        relation: row.relation,
        requestedBy: row.requested_by,
        status: row.status === 'accepted' ? 'accepted' : 'pending',
        share: {
          summary: row.share_summary,
          questions: row.share_questions,
          audio: row.share_audio,
          arrival: row.share_arrival,
        },
      }));
    },
  });
}

/** 계약 5절의 useWards(). */
export function useWards(): Ward[] {
  const { userId } = useSession();
  const { data } = useLinks();
  return userId && data ? toWards(data, userId) : [];
}

/** 구독이나 관계를 바꾸고 화면을 새로 고친다. */
export function useFamilyAction<Input = void, Output = unknown>(action: (input: Input) => Promise<Output>) {
  return useMutation({
    mutationFn: action,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['family'] }),
  });
}

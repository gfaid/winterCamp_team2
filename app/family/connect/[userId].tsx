import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { useFamilyAction, useLinks, usePlan } from '@/features/family/api';
import { openRoles, type Relation, RELATIONS, type Role } from '@/features/family/links';
import { notify } from '@/features/notifications/api';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Button,
  ChoiceGroup,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Screen,
  Section,
} from '@/ui';

/** 같은 플랜의 가족에게 연결을 요청한다. */
export default function ConnectScreen() {
  const router = useRouter();
  const { userId: otherId } = useLocalSearchParams<{ userId: string }>();
  const { userId } = useSession();
  const plan = usePlan();
  const links = useLinks();
  const [role, setRole] = useState<Role | null>(null);
  const [relation, setRelation] = useState<Relation | null>(null);

  const request = useFamilyAction(async (input: { my_role: Role; relation: Relation }) => {
    const linkId = await unwrap(supabase.rpc('request_link', { other_id: otherId, ...input }));
    void notify('link_request', { linkId });
  });

  const error = plan.error ?? links.error;
  if (error)
    return <ErrorState message={errorMessage(error)} onRetry={() => void plan.refetch()} />;
  if (plan.data === undefined || !links.data || !userId) return <Loading />;
  const other = plan.data?.members.find((member) => member.userId === otherId);
  const roles = openRoles(links.data, userId, otherId);
  if (!other || roles.length === 0) {
    return (
      <EmptyState title="연결할 수 없어요" message="이미 연결했거나 같은 플랜에 없는 분이에요." />
    );
  }

  const options = [
    { value: 'guardian' as const, label: `내가 ${other.name}님을 돌봐요` },
    { value: 'ward' as const, label: `${other.name}님이 나를 돌봐요` },
  ].filter((option) => roles.includes(option.value));
  return (
    <Screen
      footer={
        <>
          {request.isError ? <Notice tone="danger" message={errorMessage(request.error)} /> : null}
          <Button
            label="연결 요청 보내기"
            disabled={!role || !relation}
            loading={request.isPending}
            onPress={() =>
              role &&
              relation &&
              request.mutate({ my_role: role, relation }, { onSuccess: () => router.back() })
            }
          />
        </>
      }
    >
      <Section>
        <AppText variant="title">{other.name}님과 연결하기</AppText>
        <ChoiceGroup
          label="누가 누구를 돌보나요?"
          options={options}
          value={role}
          onChange={setRole}
        />
        {role ? (
          <ChoiceGroup
            label={role === 'guardian' ? `나는 ${other.name}님의` : `${other.name}님은 나의`}
            options={[...RELATIONS]}
            value={relation}
            onChange={setRelation}
          />
        ) : null}
        <AppText tone="muted">
          상대가 수락하면 돌보는 사람이 진료 요약과 물어볼 질문을 볼 수 있어요. 무엇을 보여 줄지는
          돌봄을 받는 사람이 정해요.
        </AppText>
      </Section>
    </Screen>
  );
}

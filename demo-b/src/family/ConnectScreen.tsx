import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { useFamilyAction, useLinks, usePlan } from '@/features/family/api';
import {
  openRoles,
  type Relation,
  RELATIONS,
  type Role,
  type Share,
} from '@/features/family/links';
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

import { canGuard, familyError, LIMIT_MESSAGE, useGuardianIds } from './guardians';
import { DEFAULT_SHARE, ShareSwitches } from './ShareSwitches';

type Request = { my_role: Role; relation: Relation; share: Share };

/** 같은 플랜의 가족에게 연결을 요청한다. 돌봄을 받는 쪽이면 보여 줄 내용도 함께 정한다. */
export function ConnectScreen() {
  const router = useRouter();
  const { userId: otherId } = useLocalSearchParams<{ userId: string }>();
  const { userId } = useSession();
  const plan = usePlan();
  const links = useLinks();
  const guardians = useGuardianIds(userId);
  const [role, setRole] = useState<Role | null>(null);
  const [relation, setRelation] = useState<Relation | null>(null);
  const [share, setShare] = useState<Share>(DEFAULT_SHARE);

  const request = useFamilyAction(async ({ share: chosen, ...input }: Request) => {
    const linkId = await unwrap(supabase.rpc('request_link', { other_id: otherId, ...input }));
    if (input.my_role === 'ward') {
      try {
        await unwrap(supabase.rpc('update_share', { link_id: linkId, ...chosen }));
      } catch (error) {
        // 고른 것과 다르게 공유되지 않도록 요청을 거둔다.
        await supabase.rpc('revoke_link', { link_id: linkId });
        throw error;
      }
    }
    void notify('link_request', { linkId });
  });

  const error = plan.error ?? links.error ?? guardians.error;
  if (error) {
    return (
      <ErrorState
        message={errorMessage(error)}
        onRetry={() => {
          void plan.refetch();
          void links.refetch();
          void guardians.refetch();
        }}
      />
    );
  }
  if (plan.data === undefined || !links.data || !guardians.data || !userId) return <Loading />;
  const other = plan.data?.members.find((member) => member.userId === otherId);
  const roles = openRoles(links.data, userId, otherId);
  if (request.isSuccess) {
    return (
      <Screen
        footer={<Button label="가족 화면으로" onPress={() => router.dismissTo('/my-family')} />}
      >
        <EmptyState
          title="연결을 요청했어요"
          message={`${other?.name ?? '가족'}님이 수락하면 연결돼요.`}
        />
      </Screen>
    );
  }
  if (!other || roles.length === 0) {
    return (
      <EmptyState title="연결할 수 없어요" message="이미 연결했거나 같은 플랜에 없는 분이에요." />
    );
  }

  const options = [
    { value: 'guardian' as const, label: `내가 ${other.name}님을 돌봐요` },
    { value: 'ward' as const, label: `${other.name}님이 나를 돌봐요` },
  ].filter(
    (option) =>
      roles.includes(option.value) &&
      canGuard(guardians.data, option.value === 'guardian' ? userId : otherId),
  );
  const full = options.length < roles.length;
  if (options.length === 0) return <EmptyState title="연결할 수 없어요" message={LIMIT_MESSAGE} />;
  return (
    <Screen
      footer={
        <>
          {request.isError ? <Notice tone="danger" message={familyError(request.error)} /> : null}
          <Button
            label="연결 요청 보내기"
            disabled={!role || !relation}
            loading={request.isPending}
            onPress={() => role && relation && request.mutate({ my_role: role, relation, share })}
          />
        </>
      }
    >
      <Section title={`${other.name}님과 연결하기`}>
        <ChoiceGroup
          label="누가 누구를 돌보나요?"
          options={options}
          value={role}
          onChange={setRole}
        />
        {full ? <Notice tone="soft" message={LIMIT_MESSAGE} /> : null}
        {role ? (
          <ChoiceGroup
            label={role === 'guardian' ? `나는 ${other.name}님의` : `${other.name}님은 나의`}
            options={[...RELATIONS]}
            value={relation}
            onChange={setRelation}
          />
        ) : null}
      </Section>
      {role === 'ward' ? (
        <Section flush title={`${other.name}님에게 보여 줄 내용`}>
          <ShareSwitches value={share} onChange={setShare} />
        </Section>
      ) : null}
      {role === 'guardian' ? (
        <Section title="보여 줄 내용">
          <AppText>
            무엇을 보여 줄지는 돌봄을 받는 {other.name}님이 정해요. 요청을 수락할 때 고를 수 있어요.
          </AppText>
          <AppText>
            보호자가 되면 함께 보는 내용을 대신 적고 고칠 수 있어요. 녹음과 대화 전체 글은 고칠 수
            없어요.
          </AppText>
        </Section>
      ) : null}
    </Screen>
  );
}

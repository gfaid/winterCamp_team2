import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { type Member, useFamilyAction, usePlan } from '@/features/family/api';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  Art,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
} from '@/ui';
import { demoDb } from '@b/lib/db';
import { useVisiting } from '@b/profile/profile';

import { AccessNotice, guardianError, MAX_GUARDIANS, useGuardianIds } from './guardians';

function Choose({ members, guardians }: { members: Member[]; guardians: string[] }) {
  const router = useRouter();
  const [chosen, setChosen] = useState(guardians);
  const save = useFamilyAction(() =>
    unwrap(demoDb.rpc('set_family_guardians', { guardians: chosen })),
  );
  const full = chosen.length >= MAX_GUARDIANS;
  const same = chosen.length === guardians.length && chosen.every((id) => guardians.includes(id));
  return (
    <Screen
      footer={
        <>
          {save.isError ? <Notice tone="danger" message={guardianError(save.error)} /> : null}
          <Button
            label="저장"
            disabled={same}
            loading={save.isPending}
            onPress={() => save.mutate(undefined, { onSuccess: () => router.back() })}
          />
        </>
      }
    >
      <Section title={`보호자 고르기 (최대 ${MAX_GUARDIANS}명)`}>
        {members.map((member) => {
          const on = chosen.includes(member.userId);
          return (
            <Checkbox
              key={member.userId}
              label={member.name}
              caption={on ? '보호자' : full ? '보호자가 이미 2명이에요' : '피보호자'}
              checked={on}
              onChange={(add) => {
                if (add && full) return;
                setChosen(
                  add ? [...chosen, member.userId] : chosen.filter((id) => id !== member.userId),
                );
              }}
            />
          );
        })}
        <AccessNotice />
        <AppText tone="muted">저장하면 가족 모두에게 알려요.</AppText>
      </Section>
    </Screen>
  );
}

/** 가족의 보호자. 플랜을 만든 사람이 정하고, 다른 가족은 누구인지 본다. */
export function GuardiansScreen() {
  const { userId } = useSession();
  const visiting = useVisiting();
  useRefreshOnFocus(['family']);
  const plan = usePlan();
  const guardians = useGuardianIds();

  const error = plan.error ?? guardians.error;
  if (error) {
    return (
      <ErrorState
        message={errorMessage(error)}
        onRetry={() => {
          void plan.refetch();
          void guardians.refetch();
        }}
      />
    );
  }
  if (plan.data === undefined || !guardians.data) return <Loading />;
  if (!plan.data) {
    return <EmptyState title="가족 플랜이 없어요" message="먼저 가족 플랜에 들어가 주세요." />;
  }
  const { members, ownerId } = plan.data;
  if (ownerId === userId && !visiting) {
    return <Choose members={members} guardians={guardians.data} />;
  }
  const owner = members.find((member) => member.userId === ownerId);
  return (
    <Screen>
      <Section flush title="우리 가족의 보호자">
        {members.map((member) => (
          <Row
            key={member.userId}
            left={<Art name="person" size={48} />}
            title={member.name}
            caption={guardians.data.includes(member.userId) ? '보호자' : '피보호자'}
          />
        ))}
      </Section>
      <Section>
        <AccessNotice />
        <AppText tone="muted">
          보호자는 플랜을 만든 {owner?.name ?? '가족'}님이 정할 수 있어요.
        </AppText>
      </Section>
    </Screen>
  );
}

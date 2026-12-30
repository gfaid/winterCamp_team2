// 원래 앱의 건강 정보 화면에서, 보호자도 본다는 안내와 피보호자 프로필에서의 동의만 바꾼 것
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { fromLines, toLines } from '@/features/account/healthText';
import { accountKey } from '@/features/account/account';
import { CONSENT_VERSION, CONSENTS } from '@/features/account/consents';
import { useAccountStatus } from '@/features/account/session';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Button,
  ConfirmButton,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Notice,
  Screen,
  Section,
} from '@/ui';
import { useVisiting } from '@b/profile/profile';

type Health = { conditions: string; medications: string; allergies: string; note: string };

const FIELDS = [
  { key: 'conditions', label: '앓는 병', placeholder: '한 줄에 하나씩 적어 주세요' },
  { key: 'medications', label: '먹는 약', placeholder: '한 줄에 하나씩 적어 주세요' },
  { key: 'allergies', label: '알레르기', placeholder: '한 줄에 하나씩 적어 주세요' },
  { key: 'note', label: '메모', placeholder: '의사 선생님이 알면 좋은 것' },
] as const;

const healthKey = (userId: string | null) => ['health', userId] as const;

function HealthForm({
  userId,
  initial,
  onWithdraw,
}: {
  userId: string;
  initial: Health;
  onWithdraw: () => void;
}) {
  const client = useQueryClient();
  const visiting = useVisiting();
  const [values, setValues] = useState(initial);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        supabase.from('health_profiles').upsert({
          user_id: userId,
          conditions: fromLines(values.conditions),
          medications: fromLines(values.medications),
          allergies: fromLines(values.allergies),
          note: values.note.trim(),
          updated_at: new Date().toISOString(),
        }),
      ),
    onSuccess: () => client.setQueryData(healthKey(userId), values),
  });
  const change = (key: keyof Health) => (text: string) => {
    if (!save.isIdle) save.reset();
    setValues((current) => ({ ...current, [key]: text }));
  };

  return (
    <Screen
      footer={<Button label="저장하기" loading={save.isPending} onPress={() => save.mutate()} />}
    >
      <Section>
        <AppText>본인과 우리 가족의 보호자가 보고 고칠 수 있어요.</AppText>
        {save.isSuccess ? <Notice tone="soft" message="저장했어요." /> : null}
        {save.isError ? <Notice tone="danger" message={errorMessage(save.error)} /> : null}
        {FIELDS.map(({ key, label, placeholder }) => (
          <Field
            key={key}
            label={label}
            placeholder={placeholder}
            value={values[key]}
            onChangeText={change(key)}
            multiline
            maxLength={1000}
          />
        ))}
      </Section>
      {visiting ? null : (
        <Section>
          <ConfirmButton
            label="동의 거두고 지우기"
            question="저장한 건강 정보가 모두 지워져요. 지울까요?"
            confirmLabel="네, 지울게요"
            onConfirm={onWithdraw}
          />
        </Section>
      )}
    </Screen>
  );
}

export default function HealthScreen() {
  const client = useQueryClient();
  const { userId } = useSession();
  const { account } = useAccountStatus();
  const consented = account?.healthProfileConsent ?? false;
  const visiting = useVisiting();

  const health = useQuery({
    queryKey: healthKey(userId),
    enabled: userId !== null && consented,
    queryFn: async (): Promise<Health> => {
      const row = await unwrap(
        supabase
          .from('health_profiles')
          .select('conditions, medications, allergies, note')
          .eq('user_id', userId!)
          .maybeSingle(),
      );
      return {
        conditions: toLines(row?.conditions),
        medications: toLines(row?.medications),
        allergies: toLines(row?.allergies),
        note: row?.note ?? '',
      };
    },
  });
  const consent = useMutation({
    mutationFn: (granted: boolean) =>
      unwrap(supabase.rpc('set_health_profile_consent', { granted, version: CONSENT_VERSION })),
    onSuccess: async () => {
      client.removeQueries({ queryKey: healthKey(userId) });
      await client.invalidateQueries({ queryKey: accountKey(userId) });
    },
  });

  if (!consented && visiting) {
    return (
      <EmptyState
        title="아직 저장한 건강 정보가 없어요"
        message={`${visiting.wardName}님이 직접 로그인해 동의하면 적을 수 있어요.`}
      />
    );
  }
  if (!consented) {
    return (
      <Screen
        footer={
          <Button
            label="동의하고 적기"
            loading={consent.isPending}
            onPress={() => consent.mutate(true)}
          />
        }
      >
        <Section>
          <AppText variant="title">건강 정보를 저장할까요?</AppText>
          <AppText>{CONSENTS.healthProfile.detail}</AppText>
          <AppText>우리 가족의 보호자도 보고 고칠 수 있어요.</AppText>
          <AppText>언제든 거둘 수 있고, 거두면 바로 지워요.</AppText>
          {consent.isError ? <Notice tone="danger" message={errorMessage(consent.error)} /> : null}
        </Section>
      </Screen>
    );
  }
  if (health.isError)
    return (
      <ErrorState message={errorMessage(health.error)} onRetry={() => void health.refetch()} />
    );
  if (!health.data || !userId || consent.isPending) return <Loading />;
  return (
    <HealthForm userId={userId} initial={health.data} onWithdraw={() => consent.mutate(false)} />
  );
}

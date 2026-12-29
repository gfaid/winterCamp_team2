import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { CONSENT_VERSION, CONSENTS } from '@/features/account/consents';
import { useAccountStatus } from '@/features/account/session';
import { signOut } from '@/features/account/auth';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Block,
  Button,
  Checkbox,
  ChoiceGroup,
  Field,
  Mascot,
  Notice,
  Screen,
  Section,
} from '@/ui';

/** 가입하고 처음 한 번: 이름, 미성년 여부, 동의 */
export default function OnboardingScreen() {
  const { userId, account, retry } = useAccountStatus();
  const [name, setName] = useState(account?.displayName ?? '');
  const [minor, setMinor] = useState<'yes' | 'no' | null>(null);
  const [consent, setConsent] = useState({
    privacy: false,
    healthRecord: false,
    healthProfile: false,
  });

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        supabase.rpc('complete_onboarding', {
          display_name: name,
          is_minor: minor === 'yes',
          version: CONSENT_VERSION,
          privacy: consent.privacy,
          health_record: consent.healthRecord,
          health_profile: consent.healthProfile,
        }),
      ),
    onSuccess: retry,
  });

  const complete = name.trim() !== '' && minor !== null && consent.privacy && consent.healthRecord;
  return (
    <Screen
      safeTop
      footer={
        <>
          {save.isError ? <Notice tone="danger" message={errorMessage(save.error)} /> : null}
          {!complete ? (
            <AppText tone="muted">
              이름과 나이를 적고, 필수 항목에 동의하면 시작할 수 있어요.
            </AppText>
          ) : null}
          <Button
            label="시작하기"
            disabled={!complete}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
        </>
      }
    >
      <Section>
        <Mascot pose="wave" size={150} />
        <AppText variant="title">
          처음 오셨네요
        </AppText>
        <Field
          label="이름"
          value={name}
          onChangeText={setName}
          maxLength={30}
          autoComplete="name"
        />
        <ChoiceGroup
          label="만 19세 이상이신가요?"
          options={[
            { value: 'no', label: '네, 성인이에요' },
            { value: 'yes', label: '아니요, 미성년이에요' },
          ]}
          value={minor}
          onChange={setMinor}
        />
      </Section>
      <Section flush title="동의해 주세요">
        {(['privacy', 'healthRecord', 'healthProfile'] as const).map((key) => (
          <Block key={key}>
            <Checkbox
              label={CONSENTS[key].label}
              checked={consent[key]}
              onChange={(checked) => setConsent((current) => ({ ...current, [key]: checked }))}
            />
            <AppText tone="muted">{CONSENTS[key].detail}</AppText>
          </Block>
        ))}
      </Section>
      <Section>
        <Button
          label="다른 계정으로 로그인"
          variant="secondary"
          onPress={() => userId && void signOut(userId)}
        />
      </Section>
    </Screen>
  );
}

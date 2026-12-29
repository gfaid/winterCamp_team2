import { useState } from 'react';

import { MIN_PASSWORD, signUp } from '@/features/account/auth';
import { AppText, Button, Field, Notice, Screen, Section } from '@/ui';

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await signUp(email, password);
    if ('error' in result) setError(result.error);
    else setConfirmEmail(result.confirmEmail);
    setBusy(false);
  };

  if (confirmEmail) {
    return (
      <Screen>
        <Section>
          <AppText variant="title">메일을 확인해 주세요</AppText>
          <AppText>
            {email.trim()}로 확인 메일을 보냈어요. 메일의 버튼을 누른 뒤 로그인해 주세요.
          </AppText>
        </Section>
      </Screen>
    );
  }

  const short = password !== '' && password.length < MIN_PASSWORD;
  const different = again !== '' && again !== password;
  return (
    <Screen>
      <Section>
        <Field
          label="이메일"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
        />
        <Field
          label={`비밀번호 (${MIN_PASSWORD}자 이상)`}
          value={password}
          onChangeText={setPassword}
          error={short ? `${MIN_PASSWORD}자 이상 적어 주세요` : null}
          autoCapitalize="none"
          autoComplete="new-password"
          secureTextEntry
          textContentType="newPassword"
        />
        <Field
          label="비밀번호 한 번 더"
          value={again}
          onChangeText={setAgain}
          error={different ? '비밀번호가 서로 달라요' : null}
          autoCapitalize="none"
          autoComplete="new-password"
          secureTextEntry
          textContentType="newPassword"
        />
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button
          label="가입하기"
          loading={busy}
          disabled={email.trim() === '' || password.length < MIN_PASSWORD || again !== password}
          onPress={() => void submit()}
        />
      </Section>
    </Screen>
  );
}

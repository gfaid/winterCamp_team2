import { useState } from 'react';

import { env, isConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { AppText, Button, Field, Notice, Screen } from '@/ui';

const DEMO_ACCOUNTS = [
  { name: '김순자 (환자)', email: 'soonja@demo.caremate.test' },
  { name: '김영수 (보호자)', email: 'youngsu@demo.caremate.test' },
  { name: '이미경 (보호자)', email: 'mikyung@demo.caremate.test' },
  { name: '김하늘 (자녀)', email: 'haneul@demo.caremate.test' },
];

/** 임시 화면(0단계). 파트3이 가입과 로그인 화면으로 바꾼다. */
export default function LoginScreen() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const signIn = async (email: string) => {
    setBusy(email);
    setError(null);
    const result = await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setError('로그인하지 못했어요. 비밀번호와 인터넷 연결을 확인해 주세요.');
    setBusy(null);
  };

  return (
    <Screen>
      <AppText variant="title" style={{ marginTop: 48 }}>
        CareMate
      </AppText>
      {!isConfigured ? (
        <Notice message="서버 주소가 설정되지 않았어요. README의 환경변수 설정을 확인해 주세요." />
      ) : null}
      {env.demoMode ? (
        <>
          <AppText>데모 계정을 골라 주세요.</AppText>
          <Field
            label="데모 비밀번호"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
          />
          {error ? <Notice tone="danger" message={error} /> : null}
          {DEMO_ACCOUNTS.map((account) => (
            <Button
              key={account.email}
              label={account.name}
              variant="secondary"
              disabled={password === '' || busy !== null}
              loading={busy === account.email}
              onPress={() => void signIn(account.email)}
            />
          ))}
        </>
      ) : (
        <Notice message="로그인 화면은 준비 중이에요." />
      )}
    </Screen>
  );
}

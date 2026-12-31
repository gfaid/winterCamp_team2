import { useState } from 'react';

import { isConfigured, supabase } from '@/adapters/supabase';
import { AppText, Button, Field, Notice, Screen } from '@/ui';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const signIn = async () => {
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!error) return;
    setMessage(
      error.code === 'invalid_credentials'
        ? '이메일이나 비밀번호가 맞지 않아요.'
        : '로그인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
    );
  };

  return (
    <Screen
      footer={
        <Button
          label="로그인"
          onPress={() => void signIn()}
          loading={busy}
          disabled={!isConfigured || !email.trim() || !password}
        />
      }
    >
      <AppText variant="title">처방약 인식</AppText>
      <AppText>CareMate 계정으로 로그인해 주세요.</AppText>
      {isConfigured ? null : (
        <Notice tone="danger" title="서버 주소가 없어요">
          앱을 만들 때 .env.local을 채워 주세요.
        </Notice>
      )}
      {message ? <Notice tone="danger" title={message} /> : null}
      <Field
        label="이메일"
        value={email}
        onChange={setEmail}
        keyboardType="email-address"
        maxLength={200}
      />
      <Field label="비밀번호" value={password} onChange={setPassword} secure maxLength={200} />
    </Screen>
  );
}

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { signIn } from '@/features/account/auth';
import { env, isConfigured } from '@/lib/env';
import { AppText, Button, Field, Mascot, Notice, Screen, Section } from '@/ui';

const DEMO_ACCOUNTS = [
  { name: '김순자 (환자)', email: 'soonja@demo.caremate.test' },
  { name: '김영수 (보호자)', email: 'youngsu@demo.caremate.test' },
  { name: '이미경 (보호자)', email: 'mikyung@demo.caremate.test' },
  { name: '김하늘 (자녀)', email: 'haneul@demo.caremate.test' },
];

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setError(await signIn(email, password));
    setBusy(false);
  };

  return (
    <Screen safeTop>
      <Section>
        <View style={styles.welcome}>
          <Mascot pose="wave" size={180} />
          <AppText variant="title">CareMate</AppText>
          <AppText tone="muted">진료 내용을 쉽게 정리해 가족과 나눠요.</AppText>
        </View>
        {!isConfigured ? (
          <Notice message="서버 주소가 설정되지 않았어요. README의 환경변수 설정을 확인해 주세요." />
        ) : null}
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
          label="비밀번호"
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
          textContentType="password"
        />
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button
          label="로그인"
          loading={busy}
          disabled={email.trim() === '' || password === ''}
          onPress={() => void submit()}
        />
        <Button
          label="처음이에요. 가입할게요"
          variant="secondary"
          onPress={() => router.push('/signup')}
        />
      </Section>
      {env.demoMode ? (
        <Section title="데모 계정">
          <AppText tone="muted">누르면 이메일이 채워져요.</AppText>
          {DEMO_ACCOUNTS.map((account) => (
            <Button
              key={account.email}
              label={account.name}
              variant="secondary"
              onPress={() => setEmail(account.email)}
            />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { alignItems: 'center', gap: 8, paddingTop: 40, paddingBottom: 12 },
});

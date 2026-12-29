import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { signIn } from '@/features/account/auth';
import { AppText, Button, Field, Logo, Notice, Row, Art, Scene, Screen, Section } from '@/ui';

const DEMO_ACCOUNTS = [
  { name: '김순자 (환자)', email: 'soonja@demo.caremate.test' },
  { name: '김영수 (보호자)', email: 'youngsu@demo.caremate.test' },
  { name: '이미경 (보호자)', email: 'mikyung@demo.caremate.test' },
  { name: '김하늘 (자녀)', email: 'haneul@demo.caremate.test' },
];

export function LoginScreen() {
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
    <Screen
      safeTop
      hero={
        <View style={styles.hero}>
          <Scene />
          <View style={styles.brand}>
            <Logo size={52} />
            <AppText variant="title" style={styles.name}>
              CareMate
            </AppText>
          </View>
          <AppText bold style={styles.slogan}>
            당신의 과거를 기억하고,{'\n'}오늘의 진료를 함께합니다.
          </AppText>
        </View>
      }
    >
      <Section>
        <Field
          label="이메일"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <Field
          label="비밀번호"
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
          onSubmitEditing={() => void submit()}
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
      <Section flush title="데모 계정" aside="누르면 이메일이 채워져요">
        {DEMO_ACCOUNTS.map((account) => (
          <Row
            key={account.email}
            left={<Art name="person" size={44} />}
            title={account.name}
            accessibilityLabel={account.name}
            onPress={() => setEmail(account.email)}
          />
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { height: 380, paddingHorizontal: 24, paddingTop: 32, gap: 10, overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 32, lineHeight: 40 },
  slogan: { fontSize: 19, lineHeight: 29 },
});

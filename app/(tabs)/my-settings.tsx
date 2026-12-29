import { useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { supabase } from '@/lib/supabase';
import { AppText, Button, Screen } from '@/ui';

/** 임시 화면(0단계). 파트3이 설정 화면으로 바꾼다. */
export default function SettingsTab() {
  const router = useRouter();
  const { displayName } = useSession();
  return (
    <Screen>
      <AppText variant="bodyLarge">{displayName}님으로 들어왔어요</AppText>
      <Button
        label="병원과 도착 알림"
        variant="secondary"
        onPress={() => router.push('/hospitals')}
      />
      <Button
        label="로그아웃"
        variant="secondary"
        onPress={() => void supabase.auth.signOut({ scope: 'local' })}
      />
    </Screen>
  );
}

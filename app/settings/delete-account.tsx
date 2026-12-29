import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { signOut } from '@/features/account/auth';
import { eraseVisitData } from '@/features/visit/deviceData';
import { callFunction } from '@/lib/callFunction';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import { AppText, Checkbox, ConfirmButton, Notice, Screen, Section } from '@/ui';

export default function DeleteAccountScreen() {
  const { userId } = useSession();
  const [understood, setUnderstood] = useState(false);
  const remove = useMutation({
    mutationFn: async () => {
      if (!userId) return;
      const visits = await unwrap(supabase.from('visits').select('id').eq('patient_id', userId));
      await callFunction<{ ok: true }>('delete-data', { target: 'account' });
      // 서버에서는 이미 지워졌으므로, 기기 정리가 실패해도 로그아웃한다.
      await eraseVisitData(
        userId,
        visits.map((visit) => visit.id),
      ).catch(() => undefined);
      await signOut(userId);
    },
  });

  return (
    <Screen>
      <Section>
        <AppText variant="title">계정을 지울까요?</AppText>
        <AppText>
          진료 기록, 녹음, 요약, 담아 둔 질문, 건강 정보, 가족 연결이 모두 지워져요. 지운 뒤에는
          되돌릴 수 없어요.
        </AppText>
        <AppText>내가 만든 가족 플랜에 다른 가족이 있으면 먼저 내보내야 해요.</AppText>
        {remove.isError ? <Notice tone="danger" message={errorMessage(remove.error)} /> : null}
        <Checkbox
          label="모두 지워지는 것을 알고 있어요"
          checked={understood}
          onChange={setUnderstood}
        />
        {understood ? (
          <ConfirmButton
            label="계정 지우기"
            question="정말 지울까요? 되돌릴 수 없어요."
            confirmLabel="네, 지울게요"
            loading={remove.isPending}
            onConfirm={() => remove.mutate()}
          />
        ) : null}
      </Section>
    </Screen>
  );
}

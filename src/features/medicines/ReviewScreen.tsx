// 내용 확인. 지금은 직접 적고, 나중에는 사진에서 읽은 내용을 여기서 고친다.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { errorMessage } from '@/lib/errorMessage';
import { formatDate, today } from '@/lib/format';
import { AppText, Button, Field, Notice, Screen, Section } from '@/ui';

import { addCourse, coursesKey } from './api';
import { type Draft, lastDay, readDraft } from './course';

const EMPTY: Draft = { name: '', ingredient: '', dispensedOn: '', days: '' };

export function ReviewScreen() {
  const { userId } = useSession();
  const router = useRouter();
  const client = useQueryClient();
  const [draft, setDraft] = useState(EMPTY);
  const { input, errors } = readDraft(draft, today());
  const save = useMutation({
    // 인터넷이 끊기면 기다렸다 나중에 저장하지 않고 바로 알린다.
    networkMode: 'always',
    mutationFn: addCourse,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: coursesKey(userId) });
      router.back();
    },
  });
  const change = (key: keyof Draft) => (text: string) => setDraft({ ...draft, [key]: text });

  return (
    <Screen
      footer={
        <>
          {save.error ? <Notice tone="danger" message={errorMessage(save.error)} /> : null}
          <Button
            label="맞아요"
            accessibilityHint="약을 일정에 넣어요"
            disabled={!input}
            loading={save.isPending}
            onPress={() => input && save.mutate(input)}
          />
        </>
      }
    >
      <Section title="약봉투를 보고 적어 주세요">
        <Field
          label="약 이름"
          value={draft.name}
          onChangeText={change('name')}
          maxLength={60}
        />
        <Field
          label="성분명 (없으면 비워 두세요)"
          value={draft.ingredient}
          onChangeText={change('ingredient')}
          maxLength={200}
        />
        <Field
          label="조제일"
          placeholder="예: 2026-06-20"
          value={draft.dispensedOn}
          onChangeText={change('dispensedOn')}
          error={errors.dispensedOn}
          maxLength={10}
        />
        <Field
          label="며칠 치인가요?"
          placeholder="예: 7"
          value={draft.days}
          onChangeText={change('days')}
          error={errors.days}
          keyboardType="number-pad"
          maxLength={3}
        />
      </Section>
      {input ? (
        <Section title="먹는 기간">
          <AppText variant="key">
            {`${formatDate(input.dispensedOn)}부터 ${formatDate(lastDay(input))}까지`}
          </AppText>
          <AppText>{'약봉투와 같으면 "맞아요"를 눌러 주세요.'}</AppText>
        </Section>
      ) : null}
    </Screen>
  );
}

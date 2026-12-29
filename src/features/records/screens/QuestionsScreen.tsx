// 담아 둔 질문. 보호자는 가족을 골라 질문을 더할 수 있다.
import { useState } from 'react';

import { useSession, useWards } from '@/contracts';
import { AppText, ChoiceGroup, EmptyState, ErrorState, Loading, Screen, Section } from '@/ui';

import { AddQuestionForm } from '../components/AddQuestionForm';
import { QuestionCard } from '../components/QuestionCard';
import { useQuestions } from '../hooks/useQuestions';

export function QuestionsScreen({ patientId }: { patientId?: string }) {
  const { userId } = useSession();
  const wards = useWards();
  const [picked, setPicked] = useState<string | null>(patientId ?? null);

  const target = picked ?? userId;
  const { list, patientName } = useQuestions(target);

  if (userId === null || target === null) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const isOwner = target === userId;
  const reload = () => void list.refetch();
  const pending = list.data?.filter((q) => q.status === 'pending') ?? [];
  const asked = list.data?.filter((q) => q.status === 'asked') ?? [];
  const card = (question: (typeof pending)[number]) => (
    <QuestionCard
      key={question.id}
      question={question}
      userId={userId}
      isOwner={isOwner}
      onChanged={reload}
    />
  );

  return (
    <Screen
      header={
        isOwner ? undefined : (
          <AppText variant="title">
            {patientName ? `${patientName}님의 질문` : '가족의 질문'}
          </AppText>
        )
      }
    >
      <Section>
        {wards.length > 0 ? (
          <ChoiceGroup
            label="누구의 질문인가요?"
            value={target}
            onChange={setPicked}
            options={[
              { value: userId, label: '나' },
              ...wards.map((w) => ({ value: w.userId, label: w.displayName })),
            ]}
          />
        ) : null}
        {/* key: 다른 사람을 고르면 쓰던 글을 비운다 */}
        <AddQuestionForm key={target} patientId={target} userId={userId} onAdded={reload} />
      </Section>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={reload} />
      ) : !list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <EmptyState title="담아 둔 질문이 없어요" message="궁금한 점을 적고 담기를 눌러 주세요." />
      ) : (
        <>
          <Section flush title="대기" count={pending.length}>
            {pending.map(card)}
          </Section>
          {asked.length > 0 ? (
            <Section flush title="물어봄" count={asked.length}>
              {asked.map(card)}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

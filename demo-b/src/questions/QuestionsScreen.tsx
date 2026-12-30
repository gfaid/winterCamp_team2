// 담아 둔 질문. 본인과 보호자 모두 더하고, 물어봄으로 바꾸고, 지울 수 있다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { type Question, updateMyQuestion } from '@/features/records/api/questions';
import { AddQuestionForm } from '@/features/records/components/AddQuestionForm';
import { useQuestions } from '@/features/records/hooks/useQuestions';
import { authorLabel } from '@/features/records/model/authorLabel';
import { unwrap } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Block,
  Button,
  ConfirmButton,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Notice,
  Pill,
  Screen,
  Section,
} from '@/ui';
import { PersonPicker, usePerson } from '@b/family/PersonPicker';

type Change = { status?: 'pending' | 'asked'; answer_note?: string } | 'delete';

function QuestionItem({
  question,
  userId,
  onChanged,
}: {
  question: Question;
  userId: string;
  onChanged: () => void;
}) {
  const [note, setNote] = useState(question.answerNote);
  const change = useMutation({
    mutationFn: async (what: Change) => {
      if (what !== 'delete') return updateMyQuestion(question.id, what);
      await unwrap(supabase.from('questions').delete().eq('id', question.id));
    },
    onSuccess: onChanged,
  });
  const asked = question.status === 'asked';
  return (
    <Block>
      <View>
        <AppText variant="key">{question.text}</AppText>
        <AppText variant="caption" tone="muted">
          {[
            authorLabel(question, userId),
            question.evidenceLabel && `근거: ${question.evidenceLabel} 진료`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </View>
      {asked ? (
        <>
          <Field label="답변 메모" value={note} onChangeText={setNote} multiline />
          {note.trim() === question.answerNote ? null : (
            <Button
              variant="secondary"
              label="메모 저장"
              loading={change.isPending}
              onPress={() => change.mutate({ answer_note: note.trim() })}
            />
          )}
        </>
      ) : null}
      <View style={styles.actions}>
        <Pill
          label={asked ? '다시 담기' : '물어봤어요'}
          accessibilityLabel={`${question.text} ${asked ? '다시 담기' : '물어봤어요'}`}
          disabled={change.isPending}
          onPress={() => change.mutate({ status: asked ? 'pending' : 'asked' })}
        />
      </View>
      <ConfirmButton
        label="지우기"
        accessibilityLabel={`${question.text} 지우기`}
        question="이 질문을 지울까요?"
        confirmLabel="네, 지울게요"
        loading={change.isPending}
        onConfirm={() => change.mutate('delete')}
      />
      {change.error ? (
        <Notice tone="danger" message="저장하지 못했어요. 다시 눌러 주세요." />
      ) : null}
    </Block>
  );
}

export function QuestionsScreen({ patientId }: { patientId?: string }) {
  const { userId } = useSession();
  const person = usePerson('questions', patientId);
  const { list } = useQuestions(person.id);
  if (!userId || !person.id) return <Loading />;

  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: ['questions'] });
    void queryClient.invalidateQueries({ queryKey: ['home'] });
  };
  const pending = list.data?.filter((q) => q.status === 'pending') ?? [];
  const asked = list.data?.filter((q) => q.status === 'asked') ?? [];
  const item = (question: Question) => (
    <QuestionItem
      // 메모가 다른 곳에서 바뀌면 새로 채운다.
      key={`${question.id}${question.answerNote}`}
      question={question}
      userId={userId}
      onChanged={reload}
    />
  );
  return (
    <Screen>
      <PersonPicker label="누구의 질문인가요?" person={person} />
      <Section title="질문 추가">
        {/* key: 다른 사람을 고르면 쓰던 글을 비운다 */}
        <AddQuestionForm key={person.id} patientId={person.id} userId={userId} onAdded={reload} />
        <AppText variant="caption" tone="muted">
          담은 질문은 다음에 진료 녹음을 시작하면 화면에 먼저 떠요.
        </AppText>
      </Section>
      {list.error && !list.data ? (
        <ErrorState message={list.error.message} onRetry={reload} />
      ) : !list.data ? (
        <Loading />
      ) : (
        <>
          <Section flush title="물어볼 질문" count={pending.length}>
            {pending.length > 0 ? (
              pending.map(item)
            ) : (
              <Block>
                <EmptyState
                  title="담아 둔 질문이 없어요"
                  message="궁금한 점을 적고 담기를 눌러 주세요."
                />
              </Block>
            )}
          </Section>
          {asked.length > 0 ? (
            <Section flush title="물어본 질문" count={asked.length}>
              {asked.map(item)}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { flexDirection: 'row' } });

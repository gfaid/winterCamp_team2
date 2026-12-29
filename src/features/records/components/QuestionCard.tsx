// 질문 한 개. 물어봄 표시, 답변 메모, 지우기는 환자 본인만 할 수 있다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { AppText, Block, Button, ConfirmButton, Field } from '@/ui';

import { type Question, updateMyQuestion } from '../api/questions';
import { authorLabel } from '../model/authorLabel';

type Props = { question: Question; userId: string; isOwner: boolean; onChanged: () => void };

export function QuestionCard({ question, userId, isOwner, onChanged }: Props) {
  const [note, setNote] = useState(question.answerNote);
  const update = useMutation({
    mutationFn: (changes: Parameters<typeof updateMyQuestion>[1]) =>
      updateMyQuestion(question.id, changes),
    onSuccess: onChanged,
  });
  const asked = question.status === 'asked';

  return (
    <Block>
      <AppText variant="key">{question.text}</AppText>
      <AppText tone="muted">{authorLabel(question, userId)}</AppText>
      {question.evidenceLabel ? (
        <AppText tone="muted">근거: {question.evidenceLabel} 진료</AppText>
      ) : null}

      {asked && !isOwner && question.answerNote ? (
        <AppText>답변: {question.answerNote}</AppText>
      ) : null}

      {isOwner && asked ? (
        <>
          <Field label="답변 메모" value={note} onChangeText={setNote} multiline />
          <Button
            variant="secondary"
            label="메모 저장"
            disabled={note === question.answerNote}
            loading={update.isPending}
            onPress={() => update.mutate({ answer_note: note.trim() })}
          />
        </>
      ) : null}

      {isOwner && !asked ? (
        <>
          <Button
            variant="secondary"
            label="물어봤어요"
            accessibilityLabel={`${question.text} 물어봤어요`}
            loading={update.isPending}
            onPress={() => update.mutate({ status: 'asked' })}
          />
          <ConfirmButton
            label="지우기"
            accessibilityLabel={`${question.text} 지우기`}
            question="이 질문을 지울까요?"
            confirmLabel="지우기"
            onConfirm={() => update.mutate({ status: 'dismissed' })}
          />
        </>
      ) : null}
      {update.error ? <AppText tone="danger">{update.error.message}</AppText> : null}
    </Block>
  );
}

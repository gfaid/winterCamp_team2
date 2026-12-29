// 새 질문 담기. 급한 증상이면 119 안내를 먼저 보이고 담지 않는다 (계약 6절 4항).
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { AppText, Button, Field, Notice } from '@/ui';

import { addQuestion } from '../api/recordActions';
import { looksUrgent, URGENT_MESSAGE } from '../model/urgent';

type Props = { patientId: string; userId: string; onAdded: () => void };

export function AddQuestionForm({ patientId, userId, onAdded }: Props) {
  const [text, setText] = useState('');
  const save = useMutation({
    mutationFn: (value: string) => addQuestion({ patientId, userId, text: value }),
    onSuccess: () => {
      setText('');
      onAdded();
    },
  });
  const urgent = looksUrgent(text);

  return (
    <>
      <Field
        label="궁금한 점"
        placeholder="예: 이 약은 언제까지 먹나요?"
        value={text}
        onChangeText={(value) => {
          setText(value);
          save.reset();
        }}
        multiline
      />
      <AppText tone="muted">키보드의 마이크 버튼을 누르면 말로 적을 수 있어요.</AppText>
      {urgent ? <Notice tone="danger" message={URGENT_MESSAGE} /> : null}
      {save.error ? <AppText tone="danger">{save.error.message}</AppText> : null}
      {save.isSuccess ? <AppText accessibilityLiveRegion="polite">질문을 담았어요.</AppText> : null}
      <Button
        label="담기"
        disabled={urgent || !text.trim()}
        loading={save.isPending}
        onPress={() => save.mutate(text.trim())}
      />
    </>
  );
}

// "질문으로 담기": 급한 증상이면 119 안내를 먼저 보인다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { AppText, Button, Field, Notice } from '@/ui';

import { addQuestion } from '../api/recordActions';
import { looksUrgent, URGENT_MESSAGE } from '../model/urgent';

type Props = { patientId: string; userId: string; visitId: string; sentence: string };

export function QuestionComposer({ patientId, userId, visitId, sentence }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const save = useMutation({
    mutationFn: () => addQuestion({ patientId, userId, visitId, text: text.trim() }),
  });
  const urgent = looksUrgent(text);

  if (save.isSuccess) return <AppText accessibilityLiveRegion="polite">질문을 담았어요.</AppText>;
  if (!open) {
    return (
      <Button
        variant="secondary"
        label="질문으로 담기"
        onPress={() => {
          setText(`"${sentence}" 이 부분이 더 궁금해요.`);
          setOpen(true);
        }}
      />
    );
  }
  return (
    <>
      <Field label="담을 질문" value={text} onChangeText={setText} multiline />
      {urgent ? <Notice tone="danger" message={URGENT_MESSAGE} /> : null}
      {save.error ? <AppText tone="danger">{save.error.message}</AppText> : null}
      <Button
        variant="secondary"
        label="담기"
        disabled={urgent || !text.trim()}
        loading={save.isPending}
        onPress={() => save.mutate()}
      />
      <Button variant="secondary" label="취소" onPress={() => setOpen(false)} />
    </>
  );
}

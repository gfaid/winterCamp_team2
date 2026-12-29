// 요약 문장 하나. 누르면 쉬운 설명, 녹음 듣기, 질문 담기가 펼쳐진다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { AppText, Button, Card } from '@/ui';

import { explainSentence } from '../api/recordActions';
import type { RecordDetail, Sentence } from '../api/recordDetail';
import { audioBlockedReason } from '../model/audioAvailability';
import { AudioSegment } from './AudioSegment';
import { QuestionComposer } from './QuestionComposer';

type Props = { sentence: Sentence; record: RecordDetail; userId: string };

function Explanation({ sentence }: { sentence: Sentence }) {
  // 저장된 설명이 있으면 다시 부르지 않는다.
  const load = useMutation({ mutationFn: () => explainSentence(sentence.id) });
  const explanation = sentence.explanation ?? load.data;

  if (explanation) {
    return (
      <Card tone="soft">
        <AppText bold>쉬운 설명 · AI가 정리했어요</AppText>
        <AppText variant="bodyLarge">{explanation}</AppText>
      </Card>
    );
  }
  return (
    <>
      <Button
        variant="secondary"
        label="쉬운 설명 보기"
        loading={load.isPending}
        onPress={() => load.mutate()}
      />
      {load.error ? <AppText tone="danger">{load.error.message}</AppText> : null}
    </>
  );
}

export function SentenceCard({ sentence, record, userId }: Props) {
  const [open, setOpen] = useState(false);
  const blocked = audioBlockedReason(record, sentence.startMs);

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? '누르면 접어요' : '누르면 설명과 녹음을 볼 수 있어요'}
        onPress={() => setOpen(!open)}
      >
        <AppText variant="key">{sentence.text}</AppText>
        <AppText tone="primary">{open ? '접기 ▲' : '자세히 ▼'}</AppText>
      </Pressable>
      {open ? (
        <>
          <Explanation sentence={sentence} />
          {blocked === null && record.audioPath && sentence.startMs !== null ? (
            <AudioSegment
              audioPath={record.audioPath}
              startMs={sentence.startMs}
              endMs={sentence.endMs ?? sentence.startMs}
            />
          ) : (
            <AppText tone="muted">{blocked}</AppText>
          )}
          {record.canAddQuestion ? (
            <QuestionComposer
              patientId={record.patientId}
              userId={userId}
              visitId={record.visitId}
              sentence={sentence.text}
            />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

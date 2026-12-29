// 요약 문장 하나. 누르면 쉬운 설명, 녹음 듣기, 질문 담기가 펼쳐진다.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText, Block, Button, Card, colors, Icon, MIN_TOUCH_HEIGHT } from '@/ui';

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
      <Card style={styles.explanation}>
        <AppText bold tone="primary">
          쉬운 설명 · AI가 정리했어요
        </AppText>
        <AppText variant="bodyLarge">{explanation}</AppText>
      </Card>
    );
  }
  return (
    <>
      <Button
        variant="outline"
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
    <Block soft={open}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityHint={open ? '누르면 접어요' : '누르면 설명과 녹음을 볼 수 있어요'}
        onPress={() => setOpen(!open)}
        style={styles.row}
      >
        <AppText variant="key" style={styles.text}>
          {sentence.text}
        </AppText>
        <Icon name={open ? 'up' : 'down'} size={22} color={colors.icon} />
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
    </Block>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1 },
  explanation: { backgroundColor: colors.surface },
});

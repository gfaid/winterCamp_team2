// 진료 기록에 이어서 묻는 자리. 기록에 있는 말만 찾아 주고, 진단이나 약에 대한 판단은 하지 않는다.
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { addQuestion } from '@/features/records/api/recordActions';
import { looksUrgent, URGENT_MESSAGE } from '@/features/records/model/urgent';
import { callFunction } from '@/lib/callFunction';
import { AppText, Badge, Button, colors, Field, Notice, Pill, Section } from '@/ui';

type Answer = {
  answer: string;
  sources: { visitId: string; label: string; texts: string[] }[];
  askDoctor: boolean;
};
type Props = {
  patientId: string;
  userId: string;
  /** 있으면 이 진료에서만 찾는다. */
  visitId?: string;
};

const SAMPLES = ['약은 어떻게 먹나요?', '다음 진료는 언제예요?', '어떤 검사를 했어요?'];

function SaveQuestion({ patientId, userId, visitId, text }: Props & { text: string }) {
  const save = useMutation({
    mutationFn: () => addQuestion({ patientId, userId, visitId, text }),
  });
  if (save.isSuccess) return <AppText accessibilityLiveRegion="polite">질문을 담았어요.</AppText>;
  return (
    <>
      <Button
        variant="outline"
        label="물어볼 질문으로 담기"
        loading={save.isPending}
        onPress={() => save.mutate()}
      />
      {save.error ? <AppText tone="danger">{save.error.message}</AppText> : null}
    </>
  );
}

export function AskRecords({ patientId, userId, visitId }: Props) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [talk, setTalk] = useState<{ question: string; answer: Answer }[]>([]);
  const ask = useMutation({
    mutationFn: (question: string) =>
      callFunction<Answer>('ask-records', { patientId, visitId, question }),
    onSuccess: (answer, question) => {
      setTalk((before) => [...before, { question, answer }]);
      setText('');
    },
  });
  const urgent = looksUrgent(text);
  const submit = (question: string) => {
    if (question && !looksUrgent(question) && !ask.isPending) ask.mutate(question);
  };

  return (
    <Section
      title={visitId ? '이 진료에 대해 물어보기' : '무엇이 궁금하세요?'}
      aside={<Badge label="예시 답" />}
    >
      {talk.length === 0 && !ask.isPending ? (
        <AppText tone="muted">진료 요약에서 찾아 AI가 답해요. 병을 판단하지는 않아요.</AppText>
      ) : null}
      {talk.map(({ question, answer }, i) => (
        <View key={i} style={styles.turn}>
          <View style={styles.mine}>
            <AppText bold>{question}</AppText>
          </View>
          <View style={styles.answer} accessibilityLiveRegion="polite">
            <AppText variant="caption" bold tone="primary">
              AI가 정리했어요
            </AppText>
            <AppText bold>{answer.answer}</AppText>
            {answer.sources.map((source) => (
              <View key={source.visitId} style={styles.source}>
                {source.texts.map((line) => (
                  <AppText key={line}>• {line}</AppText>
                ))}
                {visitId ? null : (
                  <View style={styles.link}>
                    <Pill
                      variant="link"
                      label={`${source.label} 기록 보기`}
                      onPress={() =>
                        router.push({
                          pathname: '/records/[visitId]',
                          params: { visitId: source.visitId },
                        })
                      }
                    />
                  </View>
                )}
              </View>
            ))}
            {answer.askDoctor ? (
              <SaveQuestion
                patientId={patientId}
                userId={userId}
                visitId={visitId}
                text={question}
              />
            ) : null}
          </View>
        </View>
      ))}
      {ask.isPending ? (
        <View style={styles.turn}>
          <View style={styles.mine}>
            <AppText bold>{ask.variables}</AppText>
          </View>
          <AppText tone="muted" accessibilityLiveRegion="polite">
            기록에서 찾고 있어요
          </AppText>
        </View>
      ) : null}
      {ask.error ? <Notice tone="danger" message={ask.error.message} /> : null}
      <View style={styles.samples}>
        {SAMPLES.filter((sample) => !talk.some((turn) => turn.question === sample)).map(
          (sample) => (
            <Pressable
              key={sample}
              accessibilityRole="button"
              disabled={ask.isPending}
              onPress={() => submit(sample)}
              style={styles.sample}
            >
              <AppText bold tone="primary">
                {sample}
              </AppText>
            </Pressable>
          ),
        )}
      </View>
      <Field
        label="직접 물어보기"
        placeholder="예: 의사 선생님이 음식은 뭐라고 하셨어요?"
        value={text}
        maxLength={200}
        onChangeText={(value) => {
          setText(value);
          ask.reset();
        }}
        onSubmitEditing={() => submit(text.trim())}
      />
      {urgent ? <Notice tone="danger" message={URGENT_MESSAGE} /> : null}
      <Button
        label="물어보기"
        variant={visitId ? 'secondary' : 'primary'}
        disabled={!text.trim() || urgent}
        loading={ask.isPending}
        onPress={() => submit(text.trim())}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  turn: { gap: 10 },
  mine: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    backgroundColor: colors.selected,
  },
  answer: {
    padding: 16,
    borderRadius: 20,
    borderTopLeftRadius: 6,
    backgroundColor: colors.field,
    gap: 8,
  },
  source: { gap: 4 },
  link: { alignItems: 'flex-start', marginLeft: -4 },
  samples: { gap: 8, alignItems: 'flex-start' },
  sample: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
});
